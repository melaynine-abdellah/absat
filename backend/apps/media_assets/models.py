import mimetypes
from django.conf import settings
from django.db import models


def _mime_to_asset_type(mime_type: str) -> str:
    """Derive asset_type string from a MIME type."""
    if not mime_type:
        return 'document'
    mime = mime_type.lower()
    if mime.startswith('image/'):
        return 'image'
    if mime.startswith('video/'):
        return 'video'
    if mime.startswith('audio/'):
        return 'audio'
    return 'document'


class MediaAsset(models.Model):
    ASSET_IMAGE = 'image'
    ASSET_VIDEO = 'video'
    ASSET_AUDIO = 'audio'
    ASSET_DOCUMENT = 'document'
    ASSET_TYPE_CHOICES = [
        (ASSET_IMAGE, 'Image'),
        (ASSET_VIDEO, 'Video'),
        (ASSET_AUDIO, 'Audio'),
        (ASSET_DOCUMENT, 'Document'),
    ]

    STATUS_PROCESSING = 'processing'
    STATUS_READY = 'ready'
    STATUS_ERROR = 'error'
    STATUS_CHOICES = [
        (STATUS_PROCESSING, 'Processing'),
        (STATUS_READY, 'Ready'),
        (STATUS_ERROR, 'Error'),
    ]

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    asset_type = models.CharField(max_length=20, choices=ASSET_TYPE_CHOICES, blank=True)
    file = models.FileField(upload_to='media_assets/%Y/%m/')
    file_size = models.BigIntegerField(null=True, blank=True, help_text='File size in bytes')
    mime_type = models.CharField(max_length=100, blank=True)
    duration = models.FloatField(null=True, blank=True, help_text='Duration in seconds for audio/video')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_READY)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='uploaded_assets',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Media Asset'
        verbose_name_plural = 'Media Assets'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.title} ({self.get_asset_type_display()})'

    def save(self, *args, **kwargs):
        # Auto-detect MIME type from file name if not set
        if self.file and not self.mime_type:
            guessed_type, _ = mimetypes.guess_type(self.file.name)
            if guessed_type:
                self.mime_type = guessed_type

        # Auto-set asset_type from MIME type
        if self.mime_type and not self.asset_type:
            self.asset_type = _mime_to_asset_type(self.mime_type)
        elif not self.asset_type:
            self.asset_type = self.ASSET_DOCUMENT

        # Populate file_size from the in-memory file if available
        if self.file and hasattr(self.file, 'size') and self.file_size is None:
            try:
                self.file_size = self.file.size
            except Exception:
                pass

        super().save(*args, **kwargs)

    @property
    def file_size_mb(self):
        if self.file_size:
            return round(self.file_size / (1024 * 1024), 2)
        return None
