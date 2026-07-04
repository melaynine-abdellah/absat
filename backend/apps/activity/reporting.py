"""
Shared platform-summary helper, used by the on-demand and scheduled weekly report.
"""

from django.db.models import Count, Sum
from django.utils import timezone


def build_stats_summary():
    """Return a dict of platform-wide counters (mirrors AdminStatsView's aggregation)."""
    from apps.users.models import User
    from apps.design_templates.models import DesignTemplate
    from apps.media_assets.models import MediaAsset
    from apps.projects.models import Project
    from apps.transcription.models import TranscriptionJob
    from apps.translation.models import TranslationJob
    from apps.video.models import VideoJob

    users_qs = User.objects.all()
    templates_qs = DesignTemplate.objects.all()
    assets_qs = MediaAsset.objects.all()
    total_size_bytes = assets_qs.aggregate(total=Sum('file_size'))['total'] or 0

    return {
        'generated_at': timezone.now().isoformat(),
        'users': {
            'total': users_qs.count(),
            'admins': users_qs.filter(role='admin').count(),
            'editors': users_qs.filter(role='editor').count(),
            'designers': users_qs.filter(role='designer').count(),
            'active': users_qs.filter(is_active=True).count(),
        },
        'templates': {
            'total': templates_qs.count(),
            'published': templates_qs.filter(status='published').count(),
            'draft': templates_qs.filter(status='draft').count(),
            'pending_review': templates_qs.filter(status='pending_review').count(),
        },
        'media_assets': {
            'total': assets_qs.count(),
            'total_size_mb': round(total_size_bytes / (1024 * 1024), 2),
        },
        'projects': {
            'total': Project.objects.count(),
        },
        'transcription_jobs': dict(
            TranscriptionJob.objects.values('status').annotate(count=Count('id')).values_list('status', 'count')
        ),
        'translation_jobs': dict(
            TranslationJob.objects.values('status').annotate(count=Count('id')).values_list('status', 'count')
        ),
        'video_jobs': dict(
            VideoJob.objects.values('status').annotate(count=Count('id')).values_list('status', 'count')
        ),
    }


def render_summary_text(summary):
    """Render the stats summary dict as a plain-text email body."""
    lines = [
        'Weekly Platform Report',
        f'Generated: {summary["generated_at"]}',
        '',
        '--- Users ---',
        f'Total: {summary["users"]["total"]} '
        f'(admins: {summary["users"]["admins"]}, editors: {summary["users"]["editors"]}, '
        f'designers: {summary["users"]["designers"]}, active: {summary["users"]["active"]})',
        '',
        '--- Templates ---',
        f'Total: {summary["templates"]["total"]} '
        f'(published: {summary["templates"]["published"]}, draft: {summary["templates"]["draft"]}, '
        f'pending review: {summary["templates"]["pending_review"]})',
        '',
        '--- Media Assets ---',
        f'Total: {summary["media_assets"]["total"]} ({summary["media_assets"]["total_size_mb"]} MB)',
        '',
        '--- Projects ---',
        f'Total: {summary["projects"]["total"]}',
        '',
        '--- Jobs ---',
        f'Transcription: {summary["transcription_jobs"]}',
        f'Translation: {summary["translation_jobs"]}',
        f'Video: {summary["video_jobs"]}',
    ]
    return '\n'.join(lines)
