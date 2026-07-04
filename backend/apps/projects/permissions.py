from rest_framework.permissions import BasePermission


class CanAccessProject(BasePermission):
    """All authenticated users can list/view projects."""
    message = 'You must be authenticated to access projects.'

    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated


class CanModifyProject(BasePermission):
    """Owner or admin can modify a project."""
    message = 'You do not have permission to modify this project.'

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == 'admin':
            return True
        return obj.owner == request.user


class CanDeleteProject(BasePermission):
    """Owner or admin can delete a project."""
    message = 'You do not have permission to delete this project.'

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == 'admin':
            return True
        return obj.owner == request.user
