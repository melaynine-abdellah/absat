from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter

from .models import Project
from .serializers import ProjectSerializer, ProjectCreateSerializer, ProjectUpdateSerializer
from .permissions import CanAccessProject, CanModifyProject, CanDeleteProject


class ProjectListView(ListCreateAPIView):
    """
    GET  /api/projects/ — List projects (authenticated users; non-admins see their own).
    POST /api/projects/ — Create a project (authenticated users).
    """
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['status', 'content_type']
    search_fields = ['title', 'description']
    ordering_fields = ['created_at', 'updated_at', 'title', 'status']
    ordering = ['-updated_at']

    def get_permissions(self):
        return [CanAccessProject()]

    def get_queryset(self):
        user = self.request.user
        qs = Project.objects.select_related('owner', 'template').prefetch_related('media_assets')
        if user.role == 'admin':
            return qs.all()
        return qs.filter(owner=user)

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ProjectCreateSerializer
        return ProjectSerializer

    def perform_create(self, serializer):
        project = serializer.save()
        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=self.request.user,
                action='project_create',
                description=f'Project "{project.title}" created.',
                object_type='project',
                object_id=project.id,
                request=self.request,
            )
        except Exception:
            pass

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        output = ProjectSerializer(serializer.instance, context={'request': request})
        return Response(output.data, status=status.HTTP_201_CREATED)


class ProjectDetailView(RetrieveUpdateDestroyAPIView):
    """
    GET    /api/projects/{id}/ — Retrieve project.
    PUT    /api/projects/{id}/ — Full update (owner or admin).
    PATCH  /api/projects/{id}/ — Partial update (owner or admin).
    DELETE /api/projects/{id}/ — Delete (owner or admin).
    """
    queryset = Project.objects.select_related('owner', 'template').prefetch_related('media_assets')

    def get_permissions(self):
        if self.request.method in ('PUT', 'PATCH', 'DELETE'):
            return [CanModifyProject()]
        return [IsAuthenticated()]

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return ProjectUpdateSerializer
        return ProjectSerializer

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        project = serializer.save()

        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=request.user,
                action='project_update',
                description=f'Project "{project.title}" updated.',
                object_type='project',
                object_id=project.id,
                request=request,
            )
        except Exception:
            pass

        output = ProjectSerializer(project, context={'request': request})
        return Response(output.data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        self.check_object_permissions(request, instance)
        instance.delete()
        return Response({'detail': 'Project deleted.'}, status=status.HTTP_200_OK)
