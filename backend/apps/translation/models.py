from django.conf import settings
from django.db import models


class TranslationJob(models.Model):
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

    SOURCE_LANG_AR = 'ar'
    SOURCE_LANG_FR = 'fr'
    SOURCE_LANG_EN = 'en'
    SOURCE_LANG_CHOICES = [
        (SOURCE_LANG_AR, 'Arabic'),
        (SOURCE_LANG_FR, 'French'),
        (SOURCE_LANG_EN, 'English'),
    ]

    TARGET_LANG_AR = 'ar'
    TARGET_LANG_FR = 'fr'
    TARGET_LANG_EN = 'en'
    TARGET_LANG_CHOICES = [
        (TARGET_LANG_AR, 'Arabic'),
        (TARGET_LANG_FR, 'French'),
        (TARGET_LANG_EN, 'English'),
    ]

    title = models.CharField(max_length=255)
    source_language = models.CharField(max_length=10, choices=SOURCE_LANG_CHOICES)
    target_language = models.CharField(max_length=10, choices=TARGET_LANG_CHOICES, default='ar')
    source_text = models.TextField()
    translated_text = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='translation_jobs',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    error_message = models.TextField(blank=True)

    class Meta:
        verbose_name = 'Translation Job'
        verbose_name_plural = 'Translation Jobs'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.title} [{self.source_language} — {self.get_status_display()}]'
