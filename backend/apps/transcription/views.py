from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter

from apps.users.permissions import IsAdmin
from .models import TranscriptionJob
from .serializers import TranscriptionJobSerializer, TranscriptionJobCreateSerializer, TranscriptionJobUpdateSerializer
from .permissions import CanManageTranscription, CanModifyTranscriptionJob
from .services import enqueue_transcription_job


class TranscriptionJobListView(ListCreateAPIView):
    """
    GET  /api/transcription/ — List transcription jobs.
    POST /api/transcription/ — Create (start) a transcription job.
    """
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['status']
    search_fields = ['title', 'language_detected']
    ordering_fields = ['created_at', 'status']
    ordering = ['-created_at']

    def get_permissions(self):
        if self.request.method == 'POST':
            return [CanManageTranscription()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        qs = TranscriptionJob.objects.select_related('created_by', 'media_asset')
        if user.role == 'admin':
            return qs.all()
        return qs.filter(created_by=user)

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return TranscriptionJobCreateSerializer
        return TranscriptionJobSerializer

    def perform_create(self, serializer):
        job = serializer.save()
        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=self.request.user,
                action='transcription_start',
                description=f'Transcription job "{job.title}" started.',
                object_type='transcription_job',
                object_id=job.id,
                request=self.request,
            )
        except Exception:
            pass

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        language = serializer.validated_data.get('language', 'auto')
        self.perform_create(serializer)
        enqueue_transcription_job(serializer.instance.id, language=language)
        output = TranscriptionJobSerializer(serializer.instance, context={'request': request})
        return Response(output.data, status=status.HTTP_201_CREATED)


class TranscriptionJobDetailView(RetrieveUpdateDestroyAPIView):
    """
    GET    /api/transcription/{id}/ — Retrieve job.
    PATCH  /api/transcription/{id}/ — Update status/result (owner or admin).
    DELETE /api/transcription/{id}/ — Delete (admin only).
    """
    queryset = TranscriptionJob.objects.select_related('created_by', 'media_asset')

    def get_permissions(self):
        if self.request.method == 'DELETE':
            return [IsAdmin()]
        if self.request.method in ('PUT', 'PATCH'):
            return [CanModifyTranscriptionJob()]
        return [IsAuthenticated()]

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return TranscriptionJobUpdateSerializer
        return TranscriptionJobSerializer

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response({'detail': 'Transcription job deleted.'}, status=status.HTTP_200_OK)
