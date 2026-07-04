from rest_framework.permissions import BasePermission


class CanManageShorts(BasePermission):
    """Editors and admins can create shorts jobs."""
    message = 'The AI shorts generator is available to editors and admins.'

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in ('editor', 'admin')
        )


class CanModifyShortsJob(BasePermission):
    """Owner or admin can modify/delete a shorts job."""
    message = 'You do not have permission to modify this shorts job.'

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == 'admin':
            return True
        return obj.created_by == request.user
