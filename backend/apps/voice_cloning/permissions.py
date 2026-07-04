from rest_framework.permissions import BasePermission


class CanManageVoiceClone(BasePermission):
    """Editors and admins can manage voice-clone jobs."""
    message = 'Voice cloning is available to editors and admins.'

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in ('editor', 'admin')
        )


class CanModifyVoiceCloneJob(BasePermission):
    """Owner or admin can modify/delete a voice-clone job."""
    message = 'You do not have permission to modify this voice-clone job.'

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == 'admin':
            return True
        return obj.created_by == request.user
