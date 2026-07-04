from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter

from apps.users.permissions import IsAdmin
from .models import TranslationJob
from .serializers import TranslationJobSerializer, TranslationJobCreateSerializer, TranslationJobUpdateSerializer
from .permissions import CanManageTranslation, CanModifyTranslationJob


class TranslationJobListView(ListCreateAPIView):
    """
    GET  /api/translation/ — List translation jobs.
    POST /api/translation/ — Create a translation job.
    """
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['status', 'source_language']
    search_fields = ['title', 'source_text']
    ordering_fields = ['created_at', 'status']
    ordering = ['-created_at']

    def get_permissions(self):
        if self.request.method == 'POST':
            return [CanManageTranslation()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        qs = TranslationJob.objects.select_related('created_by')
        if user.role == 'admin':
            return qs.all()
        return qs.filter(created_by=user)

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return TranslationJobCreateSerializer
        return TranslationJobSerializer

    def perform_create(self, serializer):
        job = serializer.save()
        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=self.request.user,
                action='translation_start',
                description=f'Translation job "{job.title}" started.',
                object_type='translation_job',
                object_id=job.id,
                request=self.request,
            )
        except Exception:
            pass

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        output = TranslationJobSerializer(serializer.instance, context={'request': request})
        return Response(output.data, status=status.HTTP_201_CREATED)


class TranslationJobDetailView(RetrieveUpdateDestroyAPIView):
    """
    GET    /api/translation/{id}/ — Retrieve job.
    PATCH  /api/translation/{id}/ — Update (owner or admin).
    DELETE /api/translation/{id}/ — Delete (admin only).
    """
    queryset = TranslationJob.objects.select_related('created_by')

    def get_permissions(self):
        if self.request.method == 'DELETE':
            return [IsAdmin()]
        if self.request.method in ('PUT', 'PATCH'):
            return [CanModifyTranslationJob()]
        return [IsAuthenticated()]

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return TranslationJobUpdateSerializer
        return TranslationJobSerializer

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response({'detail': 'Translation job deleted.'}, status=status.HTTP_200_OK)
