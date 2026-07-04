from rest_framework.permissions import BasePermission


class CanUseEditorialAssistant(BasePermission):
    """Only editors may access the AI Editorial Assistant."""
    message = 'The AI Editorial Assistant is available to editors only.'

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == 'editor'
        )
