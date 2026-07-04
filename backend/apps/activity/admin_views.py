"""
Admin dashboard views — jobs queue, review inbox, storage insights, system health,
AI quotas, bulk user actions, activity export, permissions/projects/search,
notifications, reports, and alerts.

All views are admin-only (IsAdminUser).
"""

from datetime import timedelta

import csv

from django.db.models import Sum, Count, Q
from django.http import StreamingHttpResponse
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .permissions import IsAdminUser
from .utils import log_activity


# ---------------------------------------------------------------------------
# 1. Job queue + retry
# ---------------------------------------------------------------------------

JOB_TYPE_MODELS = {}


def _job_models():
    """Lazily resolve job models to avoid app-loading-order issues."""
    if not JOB_TYPE_MODELS:
        from apps.transcription.models import TranscriptionJob
        from apps.translation.models import TranslationJob
        from apps.video.models import VideoJob

        JOB_TYPE_MODELS.update({
            'transcription': TranscriptionJob,
            'translation': TranslationJob,
            'video': VideoJob,
        })
    return JOB_TYPE_MODELS


def _serialize_job(job, job_type):
    return {
        'id': job.id,
        'job_type': job_type,
        'title': job.title,
        'status': job.status,
        'error_message': job.error_message,
        'created_by': job.created_by.email if job.created_by_id else None,
        'created_by_name': job.created_by.full_name if job.created_by_id else None,
        'created_at': job.created_at,
        'updated_at': job.updated_at,
    }


class JobQueueView(APIView):
    """
    GET /api/admin/jobs/?status=&type=
    Unified transcription + translation + video job queue. Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        status_filter = request.query_params.get('status')
        type_filter = request.query_params.get('type')

        models = _job_models()
        jobs = []
        for job_type, model in models.items():
            if type_filter and type_filter != job_type:
                continue
            qs = model.objects.select_related('created_by').all()
            if status_filter:
                qs = qs.filter(status=status_filter)
            jobs.extend(_serialize_job(j, job_type) for j in qs)

        jobs.sort(key=lambda j: j['created_at'], reverse=True)
        return Response({'count': len(jobs), 'results': jobs})


class JobRetryView(APIView):
    """
    POST /api/admin/jobs/<job_type>/<id>/retry/
    Resets a failed job to 'pending' and clears its error message. Admin only.
    """
    permission_classes = [IsAdminUser]

    def post(self, request, job_type, job_id):
        models = _job_models()
        model = models.get(job_type)
        if model is None:
            return Response({'detail': 'Unknown job type.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            job = model.objects.get(pk=job_id)
        except model.DoesNotExist:
            return Response({'detail': 'Job not found.'}, status=status.HTTP_404_NOT_FOUND)

        job.status = 'pending'
        job.error_message = ''
        job.save(update_fields=['status', 'error_message', 'updated_at'])

        try:
            log_activity(
                user=request.user,
                action='job_retry',
                description=f'Retried {job_type} job "{job.title}" (#{job.id})',
                object_type=job_type,
                object_id=job.id,
                request=request,
            )
        except Exception:
            pass

        return Response(_serialize_job(job, job_type))


# ---------------------------------------------------------------------------
# 2. Pending review inbox
# ---------------------------------------------------------------------------

class PendingReviewView(APIView):
    """
    GET /api/admin/pending-review/
    Templates awaiting admin review, with age in hours. Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        from apps.design_templates.models import DesignTemplate

        now = timezone.now()
        templates = (
            DesignTemplate.objects
            .select_related('created_by')
            .filter(status='pending_review')
            .order_by('updated_at')
        )

        results = []
        for t in templates:
            age_hours = (now - t.updated_at).total_seconds() / 3600
            results.append({
                'id': t.id,
                'title': t.title,
                'template_type': t.template_type,
                'created_by': t.created_by.email if t.created_by_id else None,
                'created_by_name': t.created_by.full_name if t.created_by_id else None,
                'updated_at': t.updated_at,
                'age_hours': round(age_hours, 1),
            })

        return Response({'count': len(results), 'results': results})


# ---------------------------------------------------------------------------
# 3. Storage insights
# ---------------------------------------------------------------------------

class StorageInsightsView(APIView):
    """
    GET /api/admin/storage/
    Storage breakdown by asset type, top-20 largest files, per-user totals. Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        from apps.media_assets.models import MediaAsset

        assets_qs = MediaAsset.objects.all()

        by_type = {}
        for row in assets_qs.values('asset_type').annotate(count=Count('id'), total_size=Sum('file_size')):
            by_type[row['asset_type'] or 'unknown'] = {
                'count': row['count'],
                'total_size_mb': round((row['total_size'] or 0) / (1024 * 1024), 2),
            }

        total_size_bytes = assets_qs.aggregate(total=Sum('file_size'))['total'] or 0

        largest = assets_qs.select_related('uploaded_by').order_by('-file_size')[:20]
        largest_files = [
            {
                'id': a.id,
                'title': a.title,
                'asset_type': a.asset_type,
                'file_size_mb': round((a.file_size or 0) / (1024 * 1024), 2),
                'uploaded_by': a.uploaded_by.email if a.uploaded_by_id else None,
                'created_at': a.created_at,
            }
            for a in largest
        ]

        by_user = []
        for row in (
            assets_qs.values('uploaded_by__email', 'uploaded_by__full_name')
            .annotate(count=Count('id'), total_size=Sum('file_size'))
            .order_by('-total_size')[:20]
        ):
            by_user.append({
                'email': row['uploaded_by__email'],
                'full_name': row['uploaded_by__full_name'],
                'count': row['count'],
                'total_size_mb': round((row['total_size'] or 0) / (1024 * 1024), 2),
            })

        return Response({
            'total_count': assets_qs.count(),
            'total_size_mb': round(total_size_bytes / (1024 * 1024), 2),
            'by_type': by_type,
            'largest_files': largest_files,
            'by_user': by_user,
        })


# ---------------------------------------------------------------------------
# 4. System health
# ---------------------------------------------------------------------------

class SystemHealthView(APIView):
    """
    GET /api/admin/system-health/
    DB ping, per-pipeline job status counts, scheduler last-run timestamps. Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        from django.db import connection
        from .models import MetricSnapshot, SystemAlert

        db_ok = True
        try:
            with connection.cursor() as cursor:
                cursor.execute('SELECT 1')
        except Exception:
            db_ok = False

        models = _job_models()
        pipelines = {}
        for job_type, model in models.items():
            pipelines[job_type] = dict(
                model.objects.values('status').annotate(count=Count('id')).values_list('status', 'count')
            )

        last_snapshot = MetricSnapshot.objects.order_by('-date').first()
        last_alert = SystemAlert.objects.order_by('-created_at').first()

        return Response({
            'database_ok': db_ok,
            'pipelines': pipelines,
            'scheduler': {
                'last_metric_snapshot_date': last_snapshot.date if last_snapshot else None,
                'last_alert_at': last_alert.created_at if last_alert else None,
            },
            'checked_at': timezone.now(),
        })


# ---------------------------------------------------------------------------
# 5. AI usage quotas
# ---------------------------------------------------------------------------

class AIQuotaView(APIView):
    """
    GET   /api/admin/ai-usage/quotas/  — per-role limits + today's usage.
    PATCH /api/admin/ai-usage/quotas/  — update a role's limits.
           Body: { "role": "editor", "transcription_daily_limit": 20, ... }
    Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        from .models import AIQuota, ActivityLog

        today_start = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)

        from apps.transcription.models import TranscriptionJob
        from apps.translation.models import TranslationJob

        results = []
        for role, _ in AIQuota.ROLE_CHOICES:
            quota, _ = AIQuota.objects.get_or_create(role=role)
            used_today = {
                'transcription': TranscriptionJob.objects.filter(
                    created_by__role=role, created_at__gte=today_start).count(),
                'translation': TranslationJob.objects.filter(
                    created_by__role=role, created_at__gte=today_start).count(),
                'editorial': ActivityLog.objects.filter(
                    user__role=role,
                    action__in=['editorial_suggest', 'editorial_chat'],
                    created_at__gte=today_start,
                ).count(),
            }
            results.append({
                'role': quota.role,
                'transcription_daily_limit': quota.transcription_daily_limit,
                'translation_daily_limit': quota.translation_daily_limit,
                'editorial_daily_limit': quota.editorial_daily_limit,
                'used_today': used_today,
            })

        return Response({'results': results})

    def patch(self, request):
        from .models import AIQuota

        role = request.data.get('role')
        valid_roles = [r for r, _ in AIQuota.ROLE_CHOICES]
        if role not in valid_roles:
            return Response({'detail': f'role must be one of {valid_roles}.'}, status=status.HTTP_400_BAD_REQUEST)

        quota, _ = AIQuota.objects.get_or_create(role=role)
        for field in ('transcription_daily_limit', 'translation_daily_limit', 'editorial_daily_limit'):
            if field in request.data:
                try:
                    setattr(quota, field, max(0, int(request.data[field])))
                except (TypeError, ValueError):
                    return Response({'detail': f'{field} must be an integer.'}, status=status.HTTP_400_BAD_REQUEST)
        quota.save()

        return Response({
            'role': quota.role,
            'transcription_daily_limit': quota.transcription_daily_limit,
            'translation_daily_limit': quota.translation_daily_limit,
            'editorial_daily_limit': quota.editorial_daily_limit,
        })


# ---------------------------------------------------------------------------
# 6. Bulk user actions
# ---------------------------------------------------------------------------

class UserBulkActionView(APIView):
    """
    POST /api/users/bulk/
    Body: { "action": "activate|deactivate|set_role|reset_password", "user_ids": [...], "role": "editor" }
    Admin only.
    """
    permission_classes = [IsAdminUser]

    VALID_ACTIONS = {'activate', 'deactivate', 'set_role', 'reset_password'}

    def post(self, request):
        from django.contrib.auth.models import BaseUserManager
        from django.core.mail import send_mail
        from django.conf import settings
        from apps.users.models import User

        action = request.data.get('action')
        user_ids = request.data.get('user_ids') or []

        if action not in self.VALID_ACTIONS:
            return Response(
                {'detail': f'action must be one of {sorted(self.VALID_ACTIONS)}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not isinstance(user_ids, list) or not user_ids:
            return Response({'detail': 'user_ids must be a non-empty list.'}, status=status.HTTP_400_BAD_REQUEST)

        users = list(User.objects.filter(id__in=user_ids))
        if not users:
            return Response({'detail': 'No matching users found.'}, status=status.HTTP_404_NOT_FOUND)

        affected = []

        if action == 'activate':
            User.objects.filter(id__in=user_ids).update(is_active=True)
            affected = [u.id for u in users]

        elif action == 'deactivate':
            User.objects.filter(id__in=user_ids).exclude(id=request.user.id).update(is_active=False)
            affected = [u.id for u in users if u.id != request.user.id]

        elif action == 'set_role':
            role = request.data.get('role')
            valid_roles = [r for r, _ in User.ROLE_CHOICES]
            if role not in valid_roles:
                return Response({'detail': f'role must be one of {valid_roles}.'}, status=status.HTTP_400_BAD_REQUEST)
            User.objects.filter(id__in=user_ids).update(role=role)
            affected = [u.id for u in users]

        elif action == 'reset_password':
            manager = BaseUserManager()
            for u in users:
                temp_password = manager.make_random_password(length=12)
                u.set_password(temp_password)
                u.save(update_fields=['password'])
                try:
                    send_mail(
                        subject='Your password has been reset',
                        message=(
                            f'Hello {u.full_name},\n\n'
                            f'An administrator has reset your password.\n'
                            f'Your new temporary password is: {temp_password}\n\n'
                            f'Please log in and change it as soon as possible.'
                        ),
                        from_email=settings.DEFAULT_FROM_EMAIL,
                        recipient_list=[u.email],
                        fail_silently=True,
                    )
                except Exception:
                    pass
                affected.append(u.id)

        try:
            log_activity(
                user=request.user,
                action='user_update',
                description=f'Bulk action "{action}" applied to {len(affected)} user(s).',
                object_type='user',
                request=request,
            )
        except Exception:
            pass

        return Response({'action': action, 'affected_user_ids': affected})


# ---------------------------------------------------------------------------
# 7. Activity log CSV export
# ---------------------------------------------------------------------------

class Echo:
    """A pseudo-buffer that the csv writer can write directly to a streaming response."""

    def write(self, value):
        return value


class ActivityExportView(APIView):
    """
    GET /api/admin/activity/export/?action=&object_type=&search=
    Streams the activity log as CSV. Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        from .models import ActivityLog

        qs = ActivityLog.objects.select_related('user').order_by('-created_at')

        action_filter = request.query_params.get('action')
        if action_filter:
            qs = qs.filter(action=action_filter)

        object_type_filter = request.query_params.get('object_type')
        if object_type_filter:
            qs = qs.filter(object_type=object_type_filter)

        search = request.query_params.get('search')
        if search:
            qs = qs.filter(
                Q(description__icontains=search)
                | Q(user__email__icontains=search)
                | Q(user__full_name__icontains=search)
            )

        def rows():
            writer = csv.writer(Echo())
            yield writer.writerow(['Date', 'User', 'Action', 'Object Type', 'Object ID', 'Description', 'IP Address'])
            for log in qs.iterator():
                yield writer.writerow([
                    log.created_at.isoformat(),
                    log.user.email if log.user_id else '',
                    log.get_action_display(),
                    log.object_type,
                    log.object_id or '',
                    log.description,
                    log.ip_address or '',
                ])

        response = StreamingHttpResponse(rows(), content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="activity_log.csv"'
        return response


# ---------------------------------------------------------------------------
# 8. Template permission matrix
# ---------------------------------------------------------------------------

class TemplatePermissionMatrixView(APIView):
    """
    GET /api/admin/templates/permissions/
    Published templates with their editable-layers configuration and usage. Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        from apps.design_templates.models import DesignTemplate

        templates = (
            DesignTemplate.objects
            .select_related('created_by')
            .filter(status='published')
            .order_by('-usage_count')
        )

        results = [
            {
                'id': t.id,
                'title': t.title,
                'template_type': t.template_type,
                'editable_layers': t.editable_layers,
                'usage_count': t.usage_count,
                'created_by': t.created_by.email if t.created_by_id else None,
            }
            for t in templates
        ]
        return Response({'count': len(results), 'results': results})


# ---------------------------------------------------------------------------
# 9. Project kanban
# ---------------------------------------------------------------------------

class ProjectKanbanView(APIView):
    """
    GET /api/admin/projects/kanban/
    All projects grouped by status. Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        from apps.projects.models import Project

        columns = {key: [] for key, _ in Project.STATUS_CHOICES}
        for p in Project.objects.select_related('owner').order_by('-updated_at'):
            columns.setdefault(p.status, []).append({
                'id': p.id,
                'title': p.title,
                'content_type': p.content_type,
                'owner': p.owner.email if p.owner_id else None,
                'owner_name': p.owner.full_name if p.owner_id else None,
                'updated_at': p.updated_at,
            })

        return Response({
            'statuses': [key for key, _ in Project.STATUS_CHOICES],
            'columns': columns,
        })


class ProjectStatusUpdateView(APIView):
    """
    PATCH /api/admin/projects/<id>/status/
    Body: { "status": "<one of Project.STATUS_CHOICES>" }
    Admin only.
    """
    permission_classes = [IsAdminUser]

    def patch(self, request, project_id):
        from apps.projects.models import Project

        try:
            project = Project.objects.get(pk=project_id)
        except Project.DoesNotExist:
            return Response({'detail': 'Project not found.'}, status=status.HTTP_404_NOT_FOUND)

        new_status = request.data.get('status')
        valid_statuses = [s for s, _ in Project.STATUS_CHOICES]
        if new_status not in valid_statuses:
            return Response({'detail': f'status must be one of {valid_statuses}.'}, status=status.HTTP_400_BAD_REQUEST)

        project.status = new_status
        if new_status == 'published' and not project.published_at:
            project.published_at = timezone.now()
        project.save()

        try:
            log_activity(
                user=request.user,
                action='project_update',
                description=f'Project "{project.title}" status set to {new_status} by admin.',
                object_type='project',
                object_id=project.id,
                request=request,
            )
        except Exception:
            pass

        return Response({'id': project.id, 'status': project.status})


# ---------------------------------------------------------------------------
# 10. Global search
# ---------------------------------------------------------------------------

class GlobalSearchView(APIView):
    """
    GET /api/admin/search/?q=...
    Search users, templates, projects, and media assets. Admin only.
    """
    permission_classes = [IsAdminUser]

    MAX_PER_TYPE = 5

    def get(self, request):
        q = request.query_params.get('q', '').strip()
        if not q:
            return Response({'users': [], 'templates': [], 'projects': [], 'media_assets': []})

        from apps.users.models import User
        from apps.design_templates.models import DesignTemplate
        from apps.projects.models import Project
        from apps.media_assets.models import MediaAsset

        users = User.objects.filter(
            Q(full_name__icontains=q) | Q(email__icontains=q)
        )[:self.MAX_PER_TYPE]

        templates = DesignTemplate.objects.filter(title__icontains=q)[:self.MAX_PER_TYPE]
        projects = Project.objects.filter(title__icontains=q)[:self.MAX_PER_TYPE]
        media = MediaAsset.objects.filter(
            Q(title__icontains=q) | Q(file__icontains=q)
        )[:self.MAX_PER_TYPE]

        return Response({
            'users': [
                {'id': u.id, 'full_name': u.full_name, 'email': u.email, 'role': u.role}
                for u in users
            ],
            'templates': [
                {'id': t.id, 'title': t.title, 'status': t.status, 'template_type': t.template_type}
                for t in templates
            ],
            'projects': [
                {'id': p.id, 'title': p.title, 'status': p.status}
                for p in projects
            ],
            'media_assets': [
                {'id': m.id, 'title': m.title, 'asset_type': m.asset_type}
                for m in media
            ],
        })


# ---------------------------------------------------------------------------
# 11. Role permission reference
# ---------------------------------------------------------------------------

class RolePermissionReferenceView(APIView):
    """
    GET /api/admin/roles/
    Static reference of what each role can do, derived from the permission
    classes used across the API. Admin only.
    """
    permission_classes = [IsAdminUser]

    CAPABILITIES = [
        ('manage_users', 'Manage users (create, edit, deactivate, reset password)'),
        ('manage_templates', 'Create and edit design templates'),
        ('approve_templates', 'Approve / reject submitted templates'),
        ('upload_media', 'Upload and manage media assets'),
        ('manage_projects', 'Create and edit projects'),
        ('run_transcription', 'Run transcription jobs'),
        ('run_translation', 'Run translation jobs'),
        ('run_video_export', 'Run video editing/export jobs'),
        ('use_editorial_ai', 'Use the AI editorial assistant'),
        ('view_admin_dashboard', 'View the admin dashboard and statistics'),
    ]

    MATRIX = {
        'admin': {
            'manage_users', 'manage_templates', 'approve_templates', 'upload_media',
            'manage_projects', 'run_transcription', 'run_translation', 'run_video_export',
            'use_editorial_ai', 'view_admin_dashboard',
        },
        'editor': {
            'upload_media', 'manage_projects', 'run_transcription', 'run_translation',
            'run_video_export', 'use_editorial_ai',
        },
        'designer': {
            'manage_templates', 'upload_media', 'manage_projects', 'use_editorial_ai',
        },
    }

    def get(self, request):
        roles = []
        for role, capabilities in self.MATRIX.items():
            roles.append({
                'role': role,
                'capabilities': {key: (key in capabilities) for key, _ in self.CAPABILITIES},
            })

        return Response({
            'capabilities': [{'key': key, 'label': label} for key, label in self.CAPABILITIES],
            'roles': roles,
        })


# ---------------------------------------------------------------------------
# 12. Notifications
# ---------------------------------------------------------------------------

class NotificationListView(APIView):
    """
    GET /api/admin/notifications/?unread=true
    The current admin's notifications. Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        from .models import Notification

        qs = Notification.objects.filter(recipient=request.user)
        if request.query_params.get('unread') == 'true':
            qs = qs.filter(is_read=False)
        qs = qs.order_by('-created_at')[:50]

        results = [
            {
                'id': n.id,
                'kind': n.kind,
                'title': n.title,
                'message': n.message,
                'link': n.link,
                'is_read': n.is_read,
                'created_at': n.created_at,
            }
            for n in qs
        ]
        unread_count = Notification.objects.filter(recipient=request.user, is_read=False).count()
        return Response({'unread_count': unread_count, 'results': results})


class NotificationMarkReadView(APIView):
    """
    POST /api/admin/notifications/<id>/read/
    Marks a notification as read. Admin only.
    """
    permission_classes = [IsAdminUser]

    def post(self, request, notification_id):
        from .models import Notification

        try:
            notification = Notification.objects.get(pk=notification_id, recipient=request.user)
        except Notification.DoesNotExist:
            return Response({'detail': 'Notification not found.'}, status=status.HTTP_404_NOT_FOUND)

        notification.is_read = True
        notification.save(update_fields=['is_read'])
        return Response({'id': notification.id, 'is_read': True})


# ---------------------------------------------------------------------------
# 13. Reports
# ---------------------------------------------------------------------------

class WeeklyReportView(APIView):
    """
    GET /api/admin/reports/weekly/
    Generates the platform summary report on demand. Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        from .reporting import build_stats_summary, render_summary_text

        summary = build_stats_summary()
        return Response({'summary': summary, 'text': render_summary_text(summary)})


class ReportConfigView(APIView):
    """
    GET/PATCH /api/admin/reports/config/
    Weekly report recipients + frequency. Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        from .models import ReportConfig

        config = ReportConfig.load()
        return Response({
            'recipient_emails': config.recipient_emails,
            'frequency': config.frequency,
            'last_sent_at': config.last_sent_at,
        })

    def patch(self, request):
        from .models import ReportConfig

        config = ReportConfig.load()
        if 'recipient_emails' in request.data:
            config.recipient_emails = request.data['recipient_emails']
        if 'frequency' in request.data:
            config.frequency = request.data['frequency']
        config.save()

        return Response({
            'recipient_emails': config.recipient_emails,
            'frequency': config.frequency,
            'last_sent_at': config.last_sent_at,
        })


# ---------------------------------------------------------------------------
# 14. System alerts
# ---------------------------------------------------------------------------

class AlertListView(APIView):
    """
    GET /api/admin/alerts/?acknowledged=false
    Anomaly alerts flagged by the scheduler's z-score baseline. Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        from .models import SystemAlert

        qs = SystemAlert.objects.all()
        ack_filter = request.query_params.get('acknowledged')
        if ack_filter is not None:
            qs = qs.filter(acknowledged=(ack_filter == 'true'))
        qs = qs.order_by('-created_at')[:100]

        results = [
            {
                'id': a.id,
                'metric_key': a.metric_key,
                'date': a.date,
                'value': a.value,
                'baseline_mean': a.baseline_mean,
                'baseline_stddev': a.baseline_stddev,
                'z_score': a.z_score,
                'acknowledged': a.acknowledged,
                'created_at': a.created_at,
            }
            for a in qs
        ]
        return Response({'count': len(results), 'results': results})


class AlertAckView(APIView):
    """
    POST /api/admin/alerts/<id>/ack/
    Acknowledges a system alert. Admin only.
    """
    permission_classes = [IsAdminUser]

    def post(self, request, alert_id):
        from .models import SystemAlert

        try:
            alert = SystemAlert.objects.get(pk=alert_id)
        except SystemAlert.DoesNotExist:
            return Response({'detail': 'Alert not found.'}, status=status.HTTP_404_NOT_FOUND)

        alert.acknowledged = True
        alert.save(update_fields=['acknowledged'])
        return Response({'id': alert.id, 'acknowledged': True})
