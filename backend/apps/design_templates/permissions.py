from rest_framework.permissions import BasePermission, SAFE_METHODS


class CanReadTemplate(BasePermission):
    """Editors and designers can read templates; admins can do everything."""
    message = 'You must be authenticated to view templates.'

    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated


class CanCreateTemplate(BasePermission):
    """Only designers and admins can create templates."""
    message = 'Only designers and admins can create templates.'

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in ('designer', 'admin')
        )


class CanModifyTemplate(BasePermission):
    """
    Admins and designers can modify templates (templates are shared design-team
    assets in this institution; see CLAUDE.md — "editors and designers manage
    templates"). Editors never modify the template itself — they fill its
    editable fields into their own Project instead.
    """
    message = 'Only designers and admins can modify templates.'

    def _allowed(self, request):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role in ('admin', 'designer')
        )

    def has_permission(self, request, view):
        return self._allowed(request)

    def has_object_permission(self, request, view, obj):
        return self._allowed(request)


class CanDeleteTemplate(BasePermission):
    """Only admins can delete templates."""
    message = 'Only admins can delete templates.'

    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated and request.user.role == 'admin'
