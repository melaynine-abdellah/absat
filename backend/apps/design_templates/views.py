from rest_framework import status
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView, ListAPIView
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter

from apps.users.permissions import IsAdmin
from .models import DesignTemplate
from .serializers import (
    DesignTemplateSerializer,
    DesignTemplateCreateSerializer,
    DesignTemplateUpdateSerializer,
    DesignTemplatePublishSerializer,
    TemplateShowcaseSerializer,
)
from .permissions import CanCreateTemplate, CanModifyTemplate, CanDeleteTemplate


class TemplateShowcaseView(ListAPIView):
    """
    GET /api/templates/showcase/ — Public list of published templates for the
    landing-page marquee. No auth, no pagination, lightweight fields only.
    """
    permission_classes = [AllowAny]
    serializer_class = TemplateShowcaseSerializer
    pagination_class = None

    def get_queryset(self):
        return (
            DesignTemplate.objects
            .filter(status=DesignTemplate.STATUS_PUBLISHED)
            .order_by('-usage_count', '-created_at')[:24]
        )


class DesignTemplateListView(ListCreateAPIView):
    """
    GET  /api/templates/ — List templates (all authenticated users).
    POST /api/templates/ — Create a template (designers + admins only).
    """
    queryset = DesignTemplate.objects.select_related('created_by').all()
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['template_type', 'status']
    search_fields = ['title', 'description', 'tags']
    ordering_fields = ['created_at', 'updated_at', 'usage_count', 'title']
    ordering = ['-created_at']

    def get_permissions(self):
        if self.request.method == 'POST':
            return [CanCreateTemplate()]
        return [IsAuthenticated()]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return DesignTemplateCreateSerializer
        return DesignTemplateSerializer

    def perform_create(self, serializer):
        template = serializer.save()
        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=self.request.user,
                action='template_create',
                description=f'Template "{template.title}" created.',
                object_type='template',
                object_id=template.id,
                request=self.request,
            )
        except Exception:
            pass

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        # Return full representation
        output = DesignTemplateSerializer(serializer.instance, context={'request': request})
        return Response(output.data, status=status.HTTP_201_CREATED)


class DesignTemplateDetailView(RetrieveUpdateDestroyAPIView):
    """
    GET    /api/templates/{id}/ — Retrieve (all authenticated).
    PUT    /api/templates/{id}/ — Full update (designer owner or admin).
    PATCH  /api/templates/{id}/ — Partial update (designer owner or admin).
    DELETE /api/templates/{id}/ — Delete (admin only).
    """
    queryset = DesignTemplate.objects.select_related('created_by').all()

    def get_permissions(self):
        if self.request.method == 'DELETE':
            return [IsAdmin()]
        if self.request.method in ('PUT', 'PATCH'):
            return [CanModifyTemplate()]
        return [IsAuthenticated()]

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return DesignTemplateUpdateSerializer
        return DesignTemplateSerializer

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        template = serializer.save()

        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=request.user,
                action='template_update',
                description=f'Template "{template.title}" updated.',
                object_type='template',
                object_id=template.id,
                request=request,
            )
        except Exception:
            pass

        output = DesignTemplateSerializer(template, context={'request': request})
        return Response(output.data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response({'detail': 'Template deleted.'}, status=status.HTTP_200_OK)


class TemplateUseView(APIView):
    """
    POST /api/templates/{id}/use/
    Increment usage count when an editor applies a template to a project.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            template = DesignTemplate.objects.get(pk=pk)
        except DesignTemplate.DoesNotExist:
            return Response({'detail': 'Template not found.'}, status=status.HTTP_404_NOT_FOUND)

        template.increment_usage()

        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=request.user,
                action='template_use',
                description=f'Template "{template.title}" used by {request.user.full_name}.',
                object_type='template',
                object_id=template.id,
                request=request,
            )
        except Exception:
            pass

        return Response({'detail': 'Usage recorded.', 'usage_count': template.usage_count})


class TemplatePublishView(APIView):
    """
    POST /api/templates/{id}/publish/
    Designer submits a draft template for admin review.
    Body: { editable_layers: { "<layer_id>": { text: bool, image: bool, color: bool } } }
    """
    permission_classes = [CanCreateTemplate]

    def post(self, request, pk):
        try:
            template = DesignTemplate.objects.get(pk=pk)
        except DesignTemplate.DoesNotExist:
            return Response({'detail': 'Template not found.'}, status=status.HTTP_404_NOT_FOUND)

        if template.status == DesignTemplate.STATUS_PUBLISHED:
            return Response({'detail': 'Template is already published.'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = DesignTemplatePublishSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        template.editable_layers = serializer.validated_data['editable_layers']
        template.status = DesignTemplate.STATUS_PENDING
        template.save(update_fields=['editable_layers', 'status', 'updated_at'])

        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=request.user,
                action='template_publish_request',
                description=f'Template "{template.title}" submitted for review.',
                object_type='template',
                object_id=template.id,
                request=request,
            )
        except Exception:
            pass

        output = DesignTemplateSerializer(template, context={'request': request})
        return Response(output.data, status=status.HTTP_200_OK)


class TemplateApproveView(APIView):
    """
    POST /api/templates/{id}/approve/   — Admin approves → published
    POST /api/templates/{id}/reject/    — Admin rejects  → back to draft
    """
    permission_classes = [IsAdmin]

    def post(self, request, pk, action):
        try:
            template = DesignTemplate.objects.get(pk=pk)
        except DesignTemplate.DoesNotExist:
            return Response({'detail': 'Template not found.'}, status=status.HTTP_404_NOT_FOUND)

        if action == 'approve':
            from django.utils import timezone
            template.status      = DesignTemplate.STATUS_PUBLISHED
            template.approved_by = request.user
            template.approved_at = timezone.now()
            log_action = 'template_approved'
            log_desc   = f'Template "{template.title}" approved and published.'
            template.save(update_fields=['status', 'approved_by', 'approved_at', 'updated_at'])
        else:
            template.status      = DesignTemplate.STATUS_DRAFT
            template.approved_by = None
            template.approved_at = None
            log_action = 'template_rejected'
            log_desc   = f'Template "{template.title}" rejected, returned to draft.'
            template.save(update_fields=['status', 'approved_by', 'approved_at', 'updated_at'])

        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=request.user,
                action=log_action,
                description=log_desc,
                object_type='template',
                object_id=template.id,
                request=request,
            )
        except Exception:
            pass

        output = DesignTemplateSerializer(template, context={'request': request})
        return Response(output.data, status=status.HTTP_200_OK)
