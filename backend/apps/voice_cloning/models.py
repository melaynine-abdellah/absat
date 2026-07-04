from django.conf import settings
from django.db import models


class VoiceCloneJob(models.Model):
    """
    Voice cloning job. Two modes:

      tts     — clone the voice in `reference_asset` and make it speak `text`.
      convert — speech-to-speech: re-voice `source_asset` with the timbre of
                `reference_asset` (RVC-style).

    Backed by a pluggable provider (local RVC on a GPU server, or an external
    API such as ElevenLabs for testing).
    """

    MODE_TTS = 'tts'
    MODE_CONVERT = 'convert'
    MODE_CHOICES = [
        (MODE_TTS, 'Text → cloned voice'),
        (MODE_CONVERT, 'Speech → cloned voice'),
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

    PROVIDER_XTTS = 'xtts'
    PROVIDER_LOCAL = 'local'
    PROVIDER_ELEVENLABS = 'elevenlabs'
    PROVIDER_CHOICES = [
        (PROVIDER_XTTS, 'Local XTTS-v2 (free)'),
        (PROVIDER_LOCAL, 'Local RVC (GPU)'),
        (PROVIDER_ELEVENLABS, 'ElevenLabs API'),
    ]

    title = models.CharField(max_length=255)
    mode = models.CharField(max_length=20, choices=MODE_CHOICES, default=MODE_TTS)
    provider = models.CharField(max_length=30, choices=PROVIDER_CHOICES, default=PROVIDER_XTTS)

    # The voice to clone (a short clean audio sample).
    reference_asset = models.ForeignKey(
        'media_assets.MediaAsset',
        on_delete=models.SET_NULL,
        null=True,
        related_name='voice_clone_reference_jobs',
    )
    # Only for convert mode: the speech to re-voice.
    source_asset = models.ForeignKey(
        'media_assets.MediaAsset',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='voice_clone_source_jobs',
    )
    # Only for tts mode.
    text = models.TextField(blank=True)
    language = models.CharField(max_length=10, blank=True, default='ar')

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    output_file = models.FileField(upload_to='voice_clones/%Y/%m/', null=True, blank=True)
    # Opaque provider state (e.g. ElevenLabs voice_id) for cleanup / reuse.
    provider_voice_id = models.CharField(max_length=120, blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='voice_clone_jobs',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    error_message = models.TextField(blank=True)

    class Meta:
        verbose_name = 'Voice Clone Job'
        verbose_name_plural = 'Voice Clone Jobs'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.title} [{self.mode} · {self.get_status_display()}]'
