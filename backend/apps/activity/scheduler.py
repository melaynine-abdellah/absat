"""
Background scheduler for the admin dashboard.

Runs in-process (no external broker) via APScheduler. Started once from
ActivityConfig.ready() — see apps.py for the autoreload-safe guard.

Jobs:
- daily_metric_snapshot:     writes yesterday's key counters to MetricSnapshot
- anomaly_check:              flags unusual counters via a z-score baseline
- stale_pending_review_check: notifies admins about templates stuck in review
- weekly_report:               emails a summary report to configured recipients
"""

import logging
import statistics
from datetime import timedelta

from django.utils import timezone

logger = logging.getLogger(__name__)

_scheduler = None

# Minimum number of prior days of history required before an anomaly can be flagged.
ANOMALY_MIN_HISTORY_DAYS = 7
ANOMALY_Z_THRESHOLD = 2.5
STALE_REVIEW_HOURS = 24


def start():
    global _scheduler
    if _scheduler is not None:
        return

    from apscheduler.schedulers.background import BackgroundScheduler

    _scheduler = BackgroundScheduler(timezone=str(timezone.get_current_timezone()))
    _scheduler.add_job(daily_metric_snapshot, 'cron', hour=0, minute=5,
                        id='daily_metric_snapshot', replace_existing=True)
    _scheduler.add_job(anomaly_check, 'cron', hour=0, minute=10,
                        id='anomaly_check', replace_existing=True)
    _scheduler.add_job(stale_pending_review_check, 'cron', minute=0,
                        id='stale_pending_review_check', replace_existing=True)
    _scheduler.add_job(weekly_report, 'cron', day_of_week='mon', hour=6, minute=0,
                        id='weekly_report', replace_existing=True)
    _scheduler.start()
    logger.info('Admin dashboard scheduler started')


def _notify_admins(kind, title, message, link=''):
    from apps.users.models import User
    from .models import Notification

    admins = User.objects.filter(role='admin', is_active=True)
    Notification.objects.bulk_create([
        Notification(recipient=admin, kind=kind, title=title, message=message, link=link)
        for admin in admins
    ])


def daily_metric_snapshot():
    """Snapshot yesterday's key counters for the anomaly baseline."""
    from apps.users.models import User
    from apps.design_templates.models import DesignTemplate
    from apps.projects.models import Project
    from apps.transcription.models import TranscriptionJob
    from apps.translation.models import TranslationJob
    from apps.video.models import VideoJob
    from .models import ActivityLog, MetricSnapshot

    target_date = timezone.localdate() - timedelta(days=1)
    start = timezone.make_aware(timezone.datetime.combine(target_date, timezone.datetime.min.time()))
    end = start + timedelta(days=1)

    metrics = {
        'new_users': User.objects.filter(date_joined__gte=start, date_joined__lt=end).count(),
        'new_templates': DesignTemplate.objects.filter(created_at__gte=start, created_at__lt=end).count(),
        'new_projects': Project.objects.filter(created_at__gte=start, created_at__lt=end).count(),
        'failed_transcription': TranscriptionJob.objects.filter(
            status='failed', updated_at__gte=start, updated_at__lt=end).count(),
        'failed_translation': TranslationJob.objects.filter(
            status='failed', updated_at__gte=start, updated_at__lt=end).count(),
        'failed_video': VideoJob.objects.filter(
            status='failed', updated_at__gte=start, updated_at__lt=end).count(),
        'ai_usage': ActivityLog.objects.filter(
            action__in=['editorial_suggest', 'editorial_chat'],
            created_at__gte=start, created_at__lt=end).count(),
    }

    for key, value in metrics.items():
        MetricSnapshot.objects.update_or_create(
            date=target_date, metric_key=key, defaults={'value': float(value)},
        )

    logger.info('Daily metric snapshot written for %s: %s', target_date, metrics)


def anomaly_check():
    """Flag metrics whose latest value deviates >2.5 stddev from its 30-day trailing baseline."""
    from .models import MetricSnapshot, SystemAlert

    target_date = timezone.localdate() - timedelta(days=1)
    today_snapshots = MetricSnapshot.objects.filter(date=target_date)

    for snap in today_snapshots:
        history = list(
            MetricSnapshot.objects.filter(
                metric_key=snap.metric_key,
                date__lt=target_date,
                date__gte=target_date - timedelta(days=30),
            ).values_list('value', flat=True)
        )
        if len(history) < ANOMALY_MIN_HISTORY_DAYS:
            continue

        mean = statistics.mean(history)
        stddev = statistics.pstdev(history)
        if stddev == 0:
            continue

        z = (snap.value - mean) / stddev
        if abs(z) <= ANOMALY_Z_THRESHOLD:
            continue

        SystemAlert.objects.create(
            metric_key=snap.metric_key,
            date=snap.date,
            value=snap.value,
            baseline_mean=mean,
            baseline_stddev=stddev,
            z_score=z,
        )
        direction = 'spiked' if z > 0 else 'dropped'
        _notify_admins(
            kind='anomaly',
            title=f'Anomaly: {snap.metric_key} {direction}',
            message=(
                f'{snap.metric_key} on {snap.date} was {snap.value:g} '
                f'(baseline {mean:.1f} ± {stddev:.1f}, z={z:.2f}).'
            ),
            link='/admin-dashboard?tab=reports',
        )

    logger.info('Anomaly check complete for %s', target_date)


def stale_pending_review_check():
    """Notify admins about templates that have sat in pending_review for >24h."""
    from apps.design_templates.models import DesignTemplate
    from .models import Notification

    cutoff = timezone.now() - timedelta(hours=STALE_REVIEW_HOURS)
    stale = DesignTemplate.objects.filter(status='pending_review', updated_at__lt=cutoff)

    for template in stale:
        link = f'/admin-templates?template={template.id}'
        # Dedupe: skip if an unread notification for this template already exists.
        already_notified = Notification.objects.filter(
            kind='stale_review', link=link, is_read=False,
        ).exists()
        if already_notified:
            continue

        _notify_admins(
            kind='stale_review',
            title=f'Template "{template.title}" awaiting review',
            message=f'"{template.title}" has been pending review for over {STALE_REVIEW_HOURS}h.',
            link=link,
        )

    logger.info('Stale pending-review check complete: %d stale template(s)', stale.count())


def weekly_report():
    """Email a platform summary to configured recipients and notify admins."""
    from django.core.mail import send_mail
    from django.conf import settings
    from .models import ReportConfig
    from .reporting import build_stats_summary, render_summary_text

    config = ReportConfig.load()
    summary = build_stats_summary()
    body = render_summary_text(summary)

    recipients = config.recipient_list()
    if recipients:
        try:
            send_mail(
                subject='Weekly Platform Report',
                message=body,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=recipients,
                fail_silently=True,
            )
        except Exception:
            logger.exception('Failed to send weekly report email')

    config.last_sent_at = timezone.now()
    config.save(update_fields=['last_sent_at'])

    _notify_admins(
        kind='weekly_report',
        title='Weekly report generated',
        message='The weekly platform summary report has been generated and sent.',
        link='/admin-dashboard?tab=reports',
    )
    logger.info('Weekly report sent to %s', recipients)
