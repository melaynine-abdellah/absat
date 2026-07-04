from rest_framework.permissions import BasePermission


class IsAdminUser(BasePermission):
    """Allow access only to users with the 'admin' role."""
    message = 'Access restricted to administrators.'

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == 'admin'
        )
