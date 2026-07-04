from django.conf import settings
from django.db import models


class DesignTemplate(models.Model):
    TEMPLATE_TYPE_NEWS_IMAGE = 'news_image'
    TEMPLATE_TYPE_SOCIAL_POST = 'social_post'
    TEMPLATE_TYPE_VIDEO = 'video'
    TEMPLATE_TYPE_CHOICES = [
        (TEMPLATE_TYPE_NEWS_IMAGE, 'News Image'),
        (TEMPLATE_TYPE_SOCIAL_POST, 'Social Media Post'),
        (TEMPLATE_TYPE_VIDEO, 'Video'),
    ]

    STATUS_DRAFT = 'draft'
    STATUS_PENDING = 'pending_review'
    STATUS_PUBLISHED = 'published'
    STATUS_ARCHIVED = 'archived'
    STATUS_CHOICES = [
        (STATUS_DRAFT, 'Draft'),
        (STATUS_PENDING, 'Pending Review'),
        (STATUS_PUBLISHED, 'Published'),
        (STATUS_ARCHIVED, 'Archived'),
    ]

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    template_type = models.CharField(max_length=30, choices=TEMPLATE_TYPE_CHOICES)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_DRAFT)
    thumbnail = models.ImageField(upload_to='templates/thumbnails/', null=True, blank=True)
    template_data = models.JSONField(default=dict, help_text='Konva canvas JSON data')
    editable_layers = models.JSONField(
        default=dict,
        blank=True,
        help_text='Per-layer editor permissions set by designer at publish time',
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='created_templates',
    )
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='approved_templates',
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    usage_count = models.PositiveIntegerField(default=0)
    tags = models.CharField(max_length=500, blank=True, help_text='Comma-separated tags')
    review_note = models.TextField(
        blank=True, default='',
        help_text='Admin feedback note shown to the designer (e.g. why a template was rejected).',
    )

    class Meta:
        verbose_name = 'Design Template'
        verbose_name_plural = 'Design Templates'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.title} ({self.get_template_type_display()})'

    def increment_usage(self):
        """Atomically increment the usage counter."""
        DesignTemplate.objects.filter(pk=self.pk).update(usage_count=models.F('usage_count') + 1)
        self.refresh_from_db(fields=['usage_count'])
