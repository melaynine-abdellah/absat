from django.conf import settings
from django.db import models


class ShortsJob(models.Model):
    """
    An AI shorts-generation job. Takes a long-form video (an uploaded media
    asset or a YouTube URL), transcribes it, asks an LLM to pick the most
    viral-worthy moments, and renders each as a vertical short.

    Inspired by AI-Youtube-Shorts-Generator, rebuilt to reuse this platform's
    own transcription (faster-whisper) and LLM (OpenRouter) infrastructure.
    """

    SOURCE_ASSET = 'asset'
    SOURCE_YOUTUBE = 'youtube'
    SOURCE_CHOICES = [
        (SOURCE_ASSET, 'Uploaded media asset'),
        (SOURCE_YOUTUBE, 'YouTube URL'),
    ]

    STATUS_PENDING = 'pending'
    STATUS_PROCESSING = 'processing'
    STATUS_COMPLETED = 'completed'
    STATUS_FAILED = 'failed'
    STATUS_CHOICES = [
        (STATUS_PENDING, 'Pending'),
        (STATUS_PROCESSING, 'Processing'),
        (STATUS_COMPLETED, 'Completed'),
        (STATUS_FAILED, 'Failed'),
    ]

    title = models.CharField(max_length=255)
    source_type = models.CharField(max_length=20, choices=SOURCE_CHOICES, default=SOURCE_ASSET)

    # When source_type == asset.
    source_asset = models.ForeignKey(
        'media_assets.MediaAsset',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='shorts_jobs',
    )
    # When source_type == youtube.
    youtube_url = models.URLField(blank=True)

    num_clips = models.PositiveSmallIntegerField(default=3)
    aspect_ratio = models.CharField(max_length=10, default='9:16')
    # Optional ISO-639-1 hint for transcription ('' / 'auto' = autodetect).
    language = models.CharField(max_length=10, blank=True, default='')

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    # Coarse progress label for the UI: downloading / transcribing / translating /
    # analyzing / rendering / done.
    stage = models.CharField(max_length=20, blank=True, default='')
    # The source rendered to a local mp4 (download result), kept for cropping.
    source_file = models.FileField(upload_to='shorts/sources/%Y/%m/', null=True, blank=True)

    # Diagnostics surfaced to the UI.
    content_type = models.CharField(max_length=40, blank=True)
    language_detected = models.CharField(max_length=10, blank=True)
    duration_seconds = models.FloatField(null=True, blank=True)
    transcript = models.JSONField(default=dict, blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='shorts_jobs',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    error_message = models.TextField(blank=True)

    class Meta:
        verbose_name = 'Shorts Job'
        verbose_name_plural = 'Shorts Jobs'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.title} [{self.get_status_display()}]'


class ShortClip(models.Model):
    """One rendered short clip belonging to a ShortsJob."""

    job = models.ForeignKey(ShortsJob, on_delete=models.CASCADE, related_name='clips')
    order = models.PositiveSmallIntegerField(default=0)

    title = models.CharField(max_length=255, blank=True)
    start_time = models.FloatField(default=0.0)
    end_time = models.FloatField(default=0.0)
    score = models.PositiveSmallIntegerField(default=0)
    hook_sentence = models.TextField(blank=True)
    virality_reason = models.TextField(blank=True)

    output_file = models.FileField(upload_to='shorts/clips/%Y/%m/', null=True, blank=True)
    error_message = models.TextField(blank=True)

    class Meta:
        ordering = ['job', 'order']

    @property
    def duration(self):
        return max(0.0, float(self.end_time) - float(self.start_time))

    def __str__(self):
        return f'{self.title or "clip"} ({self.score})'
