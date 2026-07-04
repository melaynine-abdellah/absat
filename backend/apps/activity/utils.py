"""
Utility helpers for activity logging.
Import this module wherever you need to record user actions.
"""


def _get_client_ip(request) -> str | None:
    """Extract the real client IP from the request, respecting proxies."""
    if request is None:
        return None
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        return x_forwarded_for.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR')


def log_activity(
    user,
    action: str,
    description: str = '',
    object_type: str = '',
    object_id: int | None = None,
    request=None,
) -> None:
    """
    Create an ActivityLog entry.

    Args:
        user: The User instance performing the action (may be None for system actions).
        action: One of the ActivityLog.ACTION_* constants.
        description: Human-readable description of what happened.
        object_type: Lowercase label for the affected model ('template', 'project', etc.).
        object_id: Primary key of the affected object.
        request: The current Django/DRF request object, used to extract the IP address.
    """
    # Late import to avoid circular-import issues at module load time
    from .models import ActivityLog

    ip_address = _get_client_ip(request)

    ActivityLog.objects.create(
        user=user,
        action=action,
        description=description,
        object_type=object_type,
        object_id=object_id,
        ip_address=ip_address,
    )
