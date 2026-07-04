from datetime import timedelta

from django.db.models import Sum, Count, Q
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.generics import ListAPIView
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter

from .models import ActivityLog
from .serializers import ActivityLogSerializer
from .permissions import IsAdminUser


class AdminStatsView(APIView):
    """
    GET /api/admin/stats/
    Returns platform-wide statistics. Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        from apps.users.models import User
        from apps.design_templates.models import DesignTemplate
        from apps.media_assets.models import MediaAsset
        from apps.projects.models import Project
        from apps.transcription.models import TranscriptionJob
        from apps.translation.models import TranslationJob
        from apps.video.models import VideoJob

        # ---- Users ----
        users_qs = User.objects.all()
        user_stats = {
            'total': users_qs.count(),
            'admins': users_qs.filter(role='admin').count(),
            'editors': users_qs.filter(role='editor').count(),
            'designers': users_qs.filter(role='designer').count(),
            'active': users_qs.filter(is_active=True).count(),
        }

        # ---- Templates ----
        templates_qs = DesignTemplate.objects.all()
        template_by_type = dict(
            templates_qs.values('template_type')
            .annotate(count=Count('id'))
            .values_list('template_type', 'count')
        )
        template_stats = {
            'total': templates_qs.count(),
            'published': templates_qs.filter(status='published').count(),
            'draft': templates_qs.filter(status='draft').count(),
            'archived': templates_qs.filter(status='archived').count(),
            'by_type': template_by_type,
        }

        # ---- Media Assets ----
        assets_qs = MediaAsset.objects.all()
        asset_by_type = dict(
            assets_qs.values('asset_type')
            .annotate(count=Count('id'))
            .values_list('asset_type', 'count')
        )
        total_size_bytes = assets_qs.aggregate(total=Sum('file_size'))['total'] or 0
        media_stats = {
            'total': assets_qs.count(),
            'by_type': asset_by_type,
            'total_size_mb': round(total_size_bytes / (1024 * 1024), 2),
        }

        # ---- Projects ----
        project_stats = {
            'total': Project.objects.count(),
        }

        # ---- Transcription Jobs ----
        transcription_by_status = dict(
            TranscriptionJob.objects.values('status')
            .annotate(count=Count('id'))
            .values_list('status', 'count')
        )
        transcription_stats = {
            'total': TranscriptionJob.objects.count(),
            'by_status': transcription_by_status,
        }

        # ---- Translation Jobs ----
        translation_by_status = dict(
            TranslationJob.objects.values('status')
            .annotate(count=Count('id'))
            .values_list('status', 'count')
        )
        translation_stats = {
            'total': TranslationJob.objects.count(),
            'by_status': translation_by_status,
        }

        # ---- Video Jobs ----
        video_by_status = dict(
            VideoJob.objects.values('status')
            .annotate(count=Count('id'))
            .values_list('status', 'count')
        )
        video_stats = {
            'total': VideoJob.objects.count(),
            'by_status': video_by_status,
        }

        # ---- Recent Activity ----
        recent_logs = ActivityLog.objects.select_related('user').order_by('-created_at')[:20]
        recent_activity = ActivityLogSerializer(recent_logs, many=True, context={'request': request}).data

        return Response({
            'users': user_stats,
            'templates': template_stats,
            'media_assets': media_stats,
            'projects': project_stats,
            'transcription_jobs': transcription_stats,
            'translation_jobs': translation_stats,
            'video_jobs': video_stats,
            'recent_activity': recent_activity,
        })


class ActivityLogListView(ListAPIView):
    """
    GET /api/admin/activity/
    Paginated list of all activity logs. Admin only.
    """
    permission_classes = [IsAdminUser]
    serializer_class = ActivityLogSerializer
    queryset = ActivityLog.objects.select_related('user').all()
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['action', 'object_type']
    search_fields = ['description', 'user__email', 'user__full_name']
    ordering_fields = ['created_at', 'action']
    ordering = ['-created_at']


class UserActivityView(ListAPIView):
    """
    GET /api/admin/user-activity/{user_id}/?days=30
    Returns the activity timeline for a specific user. Admin only.
    """
    permission_classes = [IsAdminUser]
    serializer_class = ActivityLogSerializer

    def get_queryset(self):
        days = int(self.request.query_params.get('days', 30))
        since = timezone.now() - timedelta(days=days)
        return (
            ActivityLog.objects
            .select_related('user')
            .filter(user_id=self.kwargs['user_id'], created_at__gte=since)
            .order_by('-created_at')
        )

    def list(self, request, *args, **kwargs):
        from django.shortcuts import get_object_or_404
        from apps.users.models import User

        user = get_object_or_404(User, pk=self.kwargs['user_id'])
        qs = self.get_queryset()
        serializer = self.get_serializer(qs, many=True)
        return Response({
            'user': {
                'id': user.id,
                'full_name': user.full_name,
                'email': user.email,
                'role': user.role,
                'is_active': user.is_active,
                'date_joined': user.date_joined.isoformat(),
            },
            'total': qs.count(),
            'activities': serializer.data,
        })


class AIUsageView(APIView):
    """
    GET /api/admin/ai-usage/?days=30
    Aggregated view of all AI tool usage across transcription, translation,
    and editorial assistant. Admin only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        from apps.transcription.models import TranscriptionJob
        from apps.translation.models import TranslationJob

        days = int(request.query_params.get('days', 30))
        since = timezone.now() - timedelta(days=days)

        def _user(u):
            if not u:
                return None
            return {'id': u.id, 'full_name': u.full_name, 'email': u.email, 'role': u.role}

        transcriptions = [
            {
                'id': j.id,
                'tool': 'transcription',
                'title': j.title,
                'user': _user(j.created_by),
                'status': j.status,
                'created_at': j.created_at.isoformat(),
                'language': j.language_detected or '',
                'result_preview': (j.result_text[:300] + '…') if len(j.result_text) > 300 else j.result_text,
            }
            for j in TranscriptionJob.objects.select_related('created_by')
            .filter(created_at__gte=since).order_by('-created_at')
        ]

        translations = [
            {
                'id': j.id,
                'tool': 'translation',
                'title': j.title,
                'user': _user(j.created_by),
                'status': j.status,
                'created_at': j.created_at.isoformat(),
                'source_language': j.source_language,
                'target_language': j.target_language,
                'source_preview': (j.source_text[:200] + '…') if len(j.source_text) > 200 else j.source_text,
                'result_preview': (j.translated_text[:200] + '…') if len(j.translated_text) > 200 else j.translated_text,
            }
            for j in TranslationJob.objects.select_related('created_by')
            .filter(created_at__gte=since).order_by('-created_at')
        ]

        editorial = [
            {
                'id': log.id,
                'tool': 'editorial_assistant',
                'action': log.action,
                'action_display': log.get_action_display(),
                'user': _user(log.user),
                'description': log.description,
                'created_at': log.created_at.isoformat(),
            }
            for log in ActivityLog.objects.select_related('user')
            .filter(action__in=['editorial_suggest', 'editorial_chat'], created_at__gte=since)
            .order_by('-created_at')
        ]

        return Response({
            'period_days': days,
            'summary': {
                'total_transcriptions': len(transcriptions),
                'total_translations': len(translations),
                'total_editorial_uses': len(editorial),
            },
            'transcription': transcriptions,
            'translation': translations,
            'editorial': editorial,
        })
