from rest_framework.permissions import BasePermission


class CanManageVideoJob(BasePermission):
    """Editors and admins can manage video jobs."""
    message = 'Video export is available to editors and admins.'

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in ('editor', 'admin')
        )


class CanModifyVideoJob(BasePermission):
    """Owner or admin can modify a video job."""
    message = 'You do not have permission to modify this video job.'

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == 'admin':
            return True
        return obj.created_by == request.user
