from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter

from .models import MediaAsset
from .serializers import MediaAssetSerializer, MediaAssetCreateSerializer, MediaAssetUpdateSerializer
from .permissions import CanUploadAsset, CanDeleteAsset


class MediaAssetListView(ListCreateAPIView):
    """
    GET  /api/media/ — List all media assets (authenticated users).
    POST /api/media/ — Upload a new asset (authenticated users).
    """
    queryset = MediaAsset.objects.select_related('uploaded_by').all()
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['asset_type', 'status']
    search_fields = ['title', 'description', 'mime_type']
    ordering_fields = ['created_at', 'file_size', 'title']
    ordering = ['-created_at']

    def get_permissions(self):
        if self.request.method == 'POST':
            return [CanUploadAsset()]
        return [IsAuthenticated()]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return MediaAssetCreateSerializer
        return MediaAssetSerializer

    def perform_create(self, serializer):
        from .retention import maybe_purge
        maybe_purge()  # enforce the 7-day retention window on every upload
        asset = serializer.save()
        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=self.request.user,
                action='asset_upload',
                description=f'Asset "{asset.title}" uploaded.',
                object_type='media_asset',
                object_id=asset.id,
                request=self.request,
            )
        except Exception:
            pass

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        output = MediaAssetSerializer(serializer.instance, context={'request': request})
        return Response(output.data, status=status.HTTP_201_CREATED)


class MediaAssetDetailView(RetrieveUpdateDestroyAPIView):
    """
    GET    /api/media/{id}/ — Retrieve asset (authenticated).
    PATCH  /api/media/{id}/ — Update metadata (owner or admin).
    DELETE /api/media/{id}/ — Delete asset (owner or admin).
    """
    queryset = MediaAsset.objects.select_related('uploaded_by').all()

    def get_permissions(self):
        if self.request.method in ('DELETE', 'PUT', 'PATCH'):
            return [CanDeleteAsset()]
        return [IsAuthenticated()]

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return MediaAssetUpdateSerializer
        return MediaAssetSerializer

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response({'detail': 'Asset deleted.'}, status=status.HTTP_200_OK)
