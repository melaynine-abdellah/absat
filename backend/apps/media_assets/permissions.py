from rest_framework.permissions import BasePermission


class CanUploadAsset(BasePermission):
    """Any authenticated user can upload assets."""
    message = 'You must be authenticated to upload assets.'

    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated


class CanDeleteAsset(BasePermission):
    """Only the uploader or an admin can delete an asset."""
    message = 'You do not have permission to delete this asset.'

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == 'admin':
            return True
        return obj.uploaded_by == request.user
