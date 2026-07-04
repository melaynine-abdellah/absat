from django.conf import settings
from django.db import models


class DubbingJob(models.Model):
    """
    A full dubbing job: transcribe a source audio/video, translate the segments,
    synthesize speech in the target language, and mux the new voice track back
    onto the original media (plus a generated subtitle file).
    """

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

    LANG_AR = 'ar'
    LANG_FR = 'fr'
    LANG_EN = 'en'
    LANG_AUTO = 'auto'
    SOURCE_LANG_CHOICES = [
        (LANG_AUTO, 'Auto-detect'),
        (LANG_AR, 'Arabic'),
        (LANG_FR, 'French'),
        (LANG_EN, 'English'),
    ]
    TARGET_LANG_CHOICES = [
        (LANG_AR, 'Arabic'),
        (LANG_FR, 'French'),
        (LANG_EN, 'English'),
    ]

    title = models.CharField(max_length=255)
    media_asset = models.ForeignKey(
        'media_assets.MediaAsset',
        on_delete=models.SET_NULL,
        null=True,
        related_name='dubbing_jobs',
    )
    source_language = models.CharField(max_length=10, choices=SOURCE_LANG_CHOICES, default=LANG_AUTO)
    target_language = models.CharField(max_length=10, choices=TARGET_LANG_CHOICES, default=LANG_AR)
    voice = models.CharField(
        max_length=100,
        blank=True,
        help_text='Edge-TTS voice id (e.g. ar-SA-HamedNeural). Blank = default for target language.',
    )

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    language_detected = models.CharField(max_length=50, blank=True)

    # Per-segment data: [{start, end, original, translated}]
    segments = models.JSONField(default=list, blank=True)

    # Generated artifacts
    output_file = models.FileField(upload_to='dubbing/%Y/%m/', null=True, blank=True)
    subtitle_file = models.FileField(upload_to='dubbing/%Y/%m/', null=True, blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='dubbing_jobs',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    error_message = models.TextField(blank=True)

    class Meta:
        verbose_name = 'Dubbing Job'
        verbose_name_plural = 'Dubbing Jobs'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.title} [{self.target_language} — {self.get_status_display()}]'
