from rest_framework.permissions import BasePermission


class CanUseLiveTranslate(BasePermission):
    """Editors and admins can use live translation."""
    message = 'Live translation is available to editors and admins.'

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in ('editor', 'admin')
        )
