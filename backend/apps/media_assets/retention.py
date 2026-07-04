"""
7-day retention policy for user-uploaded media.

All images and videos uploaded by users are stored on the platform for
``settings.MEDIA_RETENTION_DAYS`` (default 7) days, then purged:

- ``MediaAsset`` rows of type image/video older than the window are deleted
  together with their files.
- Files in ``MEDIA_ROOT/editor_uploads/`` (video-editor scratch uploads,
  TTS clips, caption JSON, exports) older than the window are deleted.

``maybe_purge()`` is called from the upload endpoints so the policy is
enforced continuously without requiring a cron job; ``purge_expired_media``
(management command) is available for scheduled runs in production.
"""
import os
import time

from django.conf import settings
from django.utils import timezone

EDITOR_UPLOAD_SUBDIR = 'editor_uploads'

# Lazy-purge throttle: at most one sweep per hour per process.
_PURGE_INTERVAL_SECONDS = 3600
_last_purge_at = 0.0


def retention_days() -> int:
    return int(getattr(settings, 'MEDIA_RETENTION_DAYS', 7))


def purge_expired_media(verbose: bool = False) -> dict:
    """Delete expired media assets + editor uploads. Returns counts."""
    from .models import MediaAsset

    cutoff = timezone.now() - timezone.timedelta(days=retention_days())
    deleted_assets = 0
    deleted_files = 0

    expired = MediaAsset.objects.filter(
        asset_type__in=[MediaAsset.ASSET_IMAGE, MediaAsset.ASSET_VIDEO],
        created_at__lt=cutoff,
    )
    for asset in expired.iterator():
        try:
            if asset.file:
                asset.file.delete(save=False)
        except Exception:
            pass  # missing file on disk must not block the row purge
        asset.delete()
        deleted_assets += 1
        if verbose:
            print(f'  deleted asset #{asset.pk} ({asset.title})')

    uploads_dir = os.path.join(settings.MEDIA_ROOT, EDITOR_UPLOAD_SUBDIR)
    cutoff_ts = time.time() - retention_days() * 86400
    if os.path.isdir(uploads_dir):
        for name in os.listdir(uploads_dir):
            path = os.path.join(uploads_dir, name)
            try:
                if os.path.isfile(path) and os.path.getmtime(path) < cutoff_ts:
                    os.unlink(path)
                    deleted_files += 1
                    if verbose:
                        print(f'  deleted editor upload {name}')
            except OSError:
                continue

    return {'assets': deleted_assets, 'editor_files': deleted_files}


def maybe_purge() -> None:
    """Throttled purge hook for upload endpoints — never raises."""
    global _last_purge_at
    now = time.time()
    if now - _last_purge_at < _PURGE_INTERVAL_SECONDS:
        return
    _last_purge_at = now
    try:
        purge_expired_media()
    except Exception:
        pass
