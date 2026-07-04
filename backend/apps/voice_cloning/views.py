from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter

from .models import VoiceCloneJob
from .serializers import VoiceCloneJobSerializer, VoiceCloneJobCreateSerializer
from .permissions import CanManageVoiceClone, CanModifyVoiceCloneJob
from .services import enqueue_voice_clone_job
from .providers import available_providers


class VoiceCloneProvidersView(APIView):
    """GET /api/voice-clone/providers/ — which providers are configured."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(available_providers())


class VoiceCloneJobListView(ListCreateAPIView):
    """
    GET  /api/voice-clone/ — List jobs.
    POST /api/voice-clone/ — Create (start) a voice-clone job.
    """
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['status', 'mode', 'provider']
    search_fields = ['title']
    ordering_fields = ['created_at', 'status']
    ordering = ['-created_at']

    def get_permissions(self):
        if self.request.method == 'POST':
            return [CanManageVoiceClone()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        qs = VoiceCloneJob.objects.select_related('created_by', 'reference_asset', 'source_asset')
        if user.role == 'admin':
            return qs.all()
        return qs.filter(created_by=user)

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return VoiceCloneJobCreateSerializer
        return VoiceCloneJobSerializer

    def perform_create(self, serializer):
        job = serializer.save()
        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=self.request.user,
                action='voice_clone_start',
                description=f'Voice clone job "{job.title}" started.',
                object_type='voice_clone_job',
                object_id=job.id,
                request=self.request,
            )
        except Exception:
            pass

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        enqueue_voice_clone_job(serializer.instance.id)
        output = VoiceCloneJobSerializer(serializer.instance, context={'request': request})
        return Response(output.data, status=status.HTTP_201_CREATED)


class VoiceCloneJobDetailView(RetrieveUpdateDestroyAPIView):
    """
    GET    /api/voice-clone/{id}/ — Retrieve (polled by the client).
    DELETE /api/voice-clone/{id}/ — Delete (owner or admin).
    """
    queryset = VoiceCloneJob.objects.select_related('created_by', 'reference_asset', 'source_asset')
    serializer_class = VoiceCloneJobSerializer

    def get_permissions(self):
        if self.request.method in ('PUT', 'PATCH', 'DELETE'):
            return [CanModifyVoiceCloneJob()]
        return [IsAuthenticated()]

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response({'detail': 'Voice clone job deleted.'}, status=status.HTTP_200_OK)
