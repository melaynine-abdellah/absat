from django.conf import settings
from django.db import models


class Project(models.Model):
    STATUS_DRAFT = 'draft'
    STATUS_IN_PROGRESS = 'in_progress'
    STATUS_REVIEW = 'review'
    STATUS_PUBLISHED = 'published'
    STATUS_ARCHIVED = 'archived'
    STATUS_CHOICES = [
        (STATUS_DRAFT, 'Draft'),
        (STATUS_IN_PROGRESS, 'In Progress'),
        (STATUS_REVIEW, 'In Review'),
        (STATUS_PUBLISHED, 'Published'),
        (STATUS_ARCHIVED, 'Archived'),
    ]

    CONTENT_ARTICLE = 'article'
    CONTENT_SOCIAL_POST = 'social_post'
    CONTENT_VIDEO = 'video'
    CONTENT_NEWS_IMAGE = 'news_image'
    CONTENT_TYPE_CHOICES = [
        (CONTENT_ARTICLE, 'Article'),
        (CONTENT_SOCIAL_POST, 'Social Post'),
        (CONTENT_VIDEO, 'Video'),
        (CONTENT_NEWS_IMAGE, 'News Image'),
    ]

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    content_type = models.CharField(max_length=30, choices=CONTENT_TYPE_CHOICES)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_DRAFT)
    template = models.ForeignKey(
        'design_templates.DesignTemplate',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='projects',
    )
    media_assets = models.ManyToManyField(
        'media_assets.MediaAsset',
        blank=True,
        related_name='projects',
    )
    project_data = models.JSONField(
        default=dict,
        blank=True,
        help_text="Editor's filled-in canvas state (elements, bgColor, canvas) "
                  "derived from the source template. Keeps the shared template untouched.",
    )
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='projects',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    published_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        verbose_name = 'Project'
        verbose_name_plural = 'Projects'
        ordering = ['-updated_at']

    def __str__(self):
        return f'{self.title} [{self.get_status_display()}]'
