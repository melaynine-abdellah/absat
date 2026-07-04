from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter

from apps.users.permissions import IsAdmin
from .models import DubbingJob
from .serializers import DubbingJobSerializer, DubbingJobCreateSerializer
from .permissions import CanManageDubbing, CanModifyDubbingJob
from .services import enqueue_dubbing_job


# Curated Edge-TTS voices exposed in the UI, grouped by target language.
AVAILABLE_VOICES = {
    'ar': [
        {'id': 'ar-SA-HamedNeural', 'label': 'حامد (ذكر · السعودية)', 'gender': 'male'},
        {'id': 'ar-SA-ZariyahNeural', 'label': 'زارية (أنثى · السعودية)', 'gender': 'female'},
        {'id': 'ar-EG-ShakirNeural', 'label': 'شاكر (ذكر · مصر)', 'gender': 'male'},
        {'id': 'ar-EG-SalmaNeural', 'label': 'سلمى (أنثى · مصر)', 'gender': 'female'},
    ],
    'fr': [
        {'id': 'fr-FR-DeniseNeural', 'label': 'Denise (femme · France)', 'gender': 'female'},
        {'id': 'fr-FR-HenriNeural', 'label': 'Henri (homme · France)', 'gender': 'male'},
    ],
    'en': [
        {'id': 'en-US-AriaNeural', 'label': 'Aria (female · US)', 'gender': 'female'},
        {'id': 'en-US-GuyNeural', 'label': 'Guy (male · US)', 'gender': 'male'},
        {'id': 'en-GB-SoniaNeural', 'label': 'Sonia (female · UK)', 'gender': 'female'},
    ],
}


class DubbingVoicesView(APIView):
    """GET /api/dubbing/voices/ — list available TTS voices per target language."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(AVAILABLE_VOICES)


class DubbingJobListView(ListCreateAPIView):
    """
    GET  /api/dubbing/ — List dubbing jobs.
    POST /api/dubbing/ — Create (start) a dubbing job.
    """
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['status', 'target_language']
    search_fields = ['title']
    ordering_fields = ['created_at', 'status']
    ordering = ['-created_at']

    def get_permissions(self):
        if self.request.method == 'POST':
            return [CanManageDubbing()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        qs = DubbingJob.objects.select_related('created_by', 'media_asset')
        if user.role == 'admin':
            return qs.all()
        return qs.filter(created_by=user)

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return DubbingJobCreateSerializer
        return DubbingJobSerializer

    def perform_create(self, serializer):
        job = serializer.save()
        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=self.request.user,
                action='dubbing_start',
                description=f'Dubbing job "{job.title}" started.',
                object_type='dubbing_job',
                object_id=job.id,
                request=self.request,
            )
        except Exception:
            pass

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        enqueue_dubbing_job(serializer.instance.id)
        output = DubbingJobSerializer(serializer.instance, context={'request': request})
        return Response(output.data, status=status.HTTP_201_CREATED)


class DubbingJobDetailView(RetrieveUpdateDestroyAPIView):
    """
    GET    /api/dubbing/{id}/ — Retrieve job (polled by the client).
    DELETE /api/dubbing/{id}/ — Delete (owner or admin).
    """
    queryset = DubbingJob.objects.select_related('created_by', 'media_asset')
    serializer_class = DubbingJobSerializer

    def get_permissions(self):
        if self.request.method == 'DELETE':
            return [CanModifyDubbingJob()]
        if self.request.method in ('PUT', 'PATCH'):
            return [CanModifyDubbingJob()]
        return [IsAuthenticated()]

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response({'detail': 'Dubbing job deleted.'}, status=status.HTTP_200_OK)
