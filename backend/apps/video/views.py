from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter

from apps.users.permissions import IsAdmin
from .models import VideoJob
from .serializers import VideoJobSerializer, VideoJobCreateSerializer, VideoJobUpdateSerializer
from .permissions import CanManageVideoJob, CanModifyVideoJob


class VideoJobListView(ListCreateAPIView):
    """
    GET  /api/video/ — List video jobs.
    POST /api/video/ — Create a video export job.
    """
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['status']
    search_fields = ['title', 'description']
    ordering_fields = ['created_at', 'status']
    ordering = ['-created_at']

    def get_permissions(self):
        if self.request.method == 'POST':
            return [CanManageVideoJob()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        qs = VideoJob.objects.select_related('created_by').prefetch_related('input_assets')
        if user.role == 'admin':
            return qs.all()
        return qs.filter(created_by=user)

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return VideoJobCreateSerializer
        return VideoJobSerializer

    def perform_create(self, serializer):
        job = serializer.save()
        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=self.request.user,
                action='video_export',
                description=f'Video job "{job.title}" created.',
                object_type='video_job',
                object_id=job.id,
                request=self.request,
            )
        except Exception:
            pass

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        output = VideoJobSerializer(serializer.instance, context={'request': request})
        return Response(output.data, status=status.HTTP_201_CREATED)


class VideoJobDetailView(RetrieveUpdateDestroyAPIView):
    """
    GET    /api/video/{id}/ — Retrieve job.
    PATCH  /api/video/{id}/ — Update (owner or admin).
    DELETE /api/video/{id}/ — Delete (admin only).
    """
    queryset = VideoJob.objects.select_related('created_by').prefetch_related('input_assets')

    def get_permissions(self):
        if self.request.method == 'DELETE':
            return [IsAdmin()]
        if self.request.method in ('PUT', 'PATCH'):
            return [CanModifyVideoJob()]
        return [IsAuthenticated()]

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return VideoJobUpdateSerializer
        return VideoJobSerializer

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response({'detail': 'Video job deleted.'}, status=status.HTTP_200_OK)
