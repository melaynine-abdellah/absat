from django.conf import settings
from django.db import models


class VideoJob(models.Model):
    STATUS_DRAFT = 'draft'
    STATUS_PROCESSING = 'processing'
    STATUS_COMPLETED = 'completed'
    STATUS_FAILED = 'failed'
    STATUS_CHOICES = [
        (STATUS_DRAFT, 'Draft'),
        (STATUS_PROCESSING, 'Processing'),
        (STATUS_COMPLETED, 'Completed'),
        (STATUS_FAILED, 'Failed'),
    ]

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_DRAFT)
    input_assets = models.ManyToManyField(
        'media_assets.MediaAsset',
        blank=True,
        related_name='video_jobs',
    )
    output_file = models.FileField(upload_to='video_exports/', null=True, blank=True)
    settings_data = models.JSONField(
        default=dict,
        help_text='Trim, merge, logo, music settings JSON',
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='video_jobs',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    error_message = models.TextField(blank=True)

    class Meta:
        verbose_name = 'Video Job'
        verbose_name_plural = 'Video Jobs'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.title} [{self.get_status_display()}]'
