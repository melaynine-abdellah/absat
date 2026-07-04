from rest_framework.permissions import BasePermission


class CanManageTranslation(BasePermission):
    """Editors and admins can manage translation jobs."""
    message = 'Translation is available to editors and admins.'

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in ('editor', 'admin')
        )


class CanModifyTranslationJob(BasePermission):
    """Owner or admin can modify a translation job."""
    message = 'You do not have permission to modify this translation job.'

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == 'admin':
            return True
        return obj.created_by == request.user
