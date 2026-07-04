from rest_framework.permissions import BasePermission


class IsAdmin(BasePermission):
    """Allow access only to users with the 'admin' role."""
    message = 'Access restricted to administrators.'

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == 'admin'
        )


class IsEditor(BasePermission):
    """Allow access only to users with the 'editor' role."""
    message = 'Access restricted to editors.'

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == 'editor'
        )


class IsDesigner(BasePermission):
    """Allow access only to users with the 'designer' role."""
    message = 'Access restricted to designers.'

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == 'designer'
        )


class IsEditorOrDesigner(BasePermission):
    """Allow access to users with the 'editor' or 'designer' role."""
    message = 'Access restricted to editors and designers.'

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in ('editor', 'designer')
        )


class IsAdminOrReadOnly(BasePermission):
    """Allow read-only to authenticated users, write to admins only."""
    message = 'Write access restricted to administrators.'

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in ('GET', 'HEAD', 'OPTIONS'):
            return True
        return request.user.role == 'admin'


class IsOwnerOrAdmin(BasePermission):
    """Allow access to the object owner or an admin."""
    message = 'You do not have permission to access this object.'

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == 'admin':
            return True
        # Support objects that track ownership via different field names
        owner = getattr(obj, 'owner', None) or getattr(obj, 'uploaded_by', None) or getattr(obj, 'created_by', None)
        return owner == request.user
