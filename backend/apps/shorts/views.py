from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.generics import ListCreateAPIView, RetrieveDestroyAPIView

from apps.users.permissions import IsAdmin
from .models import ShortsJob
from .serializers import ShortsJobSerializer, ShortsJobCreateSerializer
from .permissions import CanManageShorts, CanModifyShortsJob
from .services import enqueue_shorts_job


class ShortsJobListView(ListCreateAPIView):
    """
    GET  /api/shorts/ — List shorts jobs (own jobs for non-admins).
    POST /api/shorts/ — Create a shorts-generation job (editors + admins).
    """
    ordering = ['-created_at']

    def get_permissions(self):
        if self.request.method == 'POST':
            return [CanManageShorts()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        qs = (
            ShortsJob.objects
            .select_related('created_by', 'source_asset')
            .prefetch_related('clips')
        )
        if user.role == 'admin':
            return qs.all()
        return qs.filter(created_by=user)

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ShortsJobCreateSerializer
        return ShortsJobSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        job = serializer.save()

        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=request.user,
                action='shorts_generate',
                description=f'AI shorts job "{job.title}" created.',
                object_type='shorts_job',
                object_id=job.id,
                request=request,
            )
        except Exception:
            pass

        enqueue_shorts_job(job.id)
        output = ShortsJobSerializer(job, context={'request': request})
        return Response(output.data, status=status.HTTP_201_CREATED)


class ShortsJobDetailView(RetrieveDestroyAPIView):
    """
    GET    /api/shorts/{id}/ — Retrieve a job (with clips); poll for status.
    DELETE /api/shorts/{id}/ — Delete (owner or admin).
    """
    queryset = (
        ShortsJob.objects
        .select_related('created_by', 'source_asset')
        .prefetch_related('clips')
    )
    serializer_class = ShortsJobSerializer

    def get_permissions(self):
        if self.request.method == 'DELETE':
            return [CanModifyShortsJob()]
        return [IsAuthenticated()]

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response({'detail': 'Shorts job deleted.'}, status=status.HTTP_200_OK)
