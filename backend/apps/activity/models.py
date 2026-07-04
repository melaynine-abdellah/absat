from django.conf import settings
from django.db import models


class ActivityLog(models.Model):
    ACTION_LOGIN = 'login'
    ACTION_LOGOUT = 'logout'
    ACTION_TEMPLATE_CREATE = 'template_create'
    ACTION_TEMPLATE_UPDATE = 'template_update'
    ACTION_ASSET_UPLOAD = 'asset_upload'
    ACTION_PROJECT_CREATE = 'project_create'
    ACTION_PROJECT_UPDATE = 'project_update'
    ACTION_TRANSCRIPTION_START = 'transcription_start'
    ACTION_TRANSLATION_START = 'translation_start'
    ACTION_VIDEO_EXPORT = 'video_export'
    ACTION_USER_CREATE = 'user_create'
    ACTION_USER_UPDATE = 'user_update'
    ACTION_EDITORIAL_SUGGEST = 'editorial_suggest'
    ACTION_EDITORIAL_CHAT = 'editorial_chat'
    ACTION_JOB_RETRY = 'job_retry'

    ACTION_CHOICES = [
        (ACTION_LOGIN, 'Login'),
        (ACTION_LOGOUT, 'Logout'),
        (ACTION_TEMPLATE_CREATE, 'Template Created'),
        (ACTION_TEMPLATE_UPDATE, 'Template Updated'),
        (ACTION_ASSET_UPLOAD, 'Asset Uploaded'),
        (ACTION_PROJECT_CREATE, 'Project Created'),
        (ACTION_PROJECT_UPDATE, 'Project Updated'),
        (ACTION_TRANSCRIPTION_START, 'Transcription Started'),
        (ACTION_TRANSLATION_START, 'Translation Started'),
        (ACTION_VIDEO_EXPORT, 'Video Exported'),
        (ACTION_USER_CREATE, 'User Created'),
        (ACTION_USER_UPDATE, 'User Updated'),
        (ACTION_EDITORIAL_SUGGEST, 'AI Editorial Suggest'),
        (ACTION_EDITORIAL_CHAT, 'AI Editorial Chat'),
        (ACTION_JOB_RETRY, 'Job Retried'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='activity_logs',
    )
    action = models.CharField(max_length=50, choices=ACTION_CHOICES)
    description = models.TextField(blank=True)
    object_type = models.CharField(max_length=50, blank=True, help_text="e.g. 'template', 'project'")
    object_id = models.PositiveIntegerField(null=True, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Activity Log'
        verbose_name_plural = 'Activity Logs'
        ordering = ['-created_at']

    def __str__(self):
        user_label = self.user.email if self.user else 'Unknown'
        return f'[{self.created_at:%Y-%m-%d %H:%M}] {user_label} — {self.get_action_display()}'


class AIQuota(models.Model):
    """Per-role daily usage limits for AI-backed tools (transcription, translation, editorial)."""

    ROLE_ADMIN = 'admin'
    ROLE_EDITOR = 'editor'
    ROLE_DESIGNER = 'designer'
    ROLE_CHOICES = [
        (ROLE_ADMIN, 'Admin'),
        (ROLE_EDITOR, 'Editor'),
        (ROLE_DESIGNER, 'Designer'),
    ]

    role = models.CharField(max_length=20, choices=ROLE_CHOICES, unique=True)
    transcription_daily_limit = models.PositiveIntegerField(default=20)
    translation_daily_limit = models.PositiveIntegerField(default=20)
    editorial_daily_limit = models.PositiveIntegerField(default=50)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'AI Quota'
        verbose_name_plural = 'AI Quotas'
        ordering = ['role']

    def __str__(self):
        return f'AI quota — {self.get_role_display()}'


class Notification(models.Model):
    """In-app notification for admins (stale reviews, weekly reports, anomaly alerts)."""

    KIND_STALE_REVIEW = 'stale_review'
    KIND_WEEKLY_REPORT = 'weekly_report'
    KIND_ANOMALY = 'anomaly'
    KIND_CHOICES = [
        (KIND_STALE_REVIEW, 'Stale Review'),
        (KIND_WEEKLY_REPORT, 'Weekly Report'),
        (KIND_ANOMALY, 'Anomaly Alert'),
    ]

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    kind = models.CharField(max_length=30, choices=KIND_CHOICES)
    title = models.CharField(max_length=255)
    message = models.TextField(blank=True)
    link = models.CharField(max_length=255, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Notification'
        verbose_name_plural = 'Notifications'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.title} → {self.recipient.email}'


class ReportConfig(models.Model):
    """Singleton-style configuration for the weekly admin summary report."""

    recipient_emails = models.TextField(
        blank=True,
        help_text='Comma-separated list of email addresses to receive the weekly report.',
    )
    frequency = models.CharField(max_length=20, default='weekly')
    last_sent_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = 'Report Config'
        verbose_name_plural = 'Report Config'

    def __str__(self):
        return f'Report config ({self.frequency})'

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def recipient_list(self):
        return [e.strip() for e in self.recipient_emails.split(',') if e.strip()]


class MetricSnapshot(models.Model):
    """Daily snapshot of a key platform counter, used as the anomaly-detection baseline."""

    date = models.DateField()
    metric_key = models.CharField(max_length=50)
    value = models.FloatField()

    class Meta:
        verbose_name = 'Metric Snapshot'
        verbose_name_plural = 'Metric Snapshots'
        ordering = ['-date']
        unique_together = ('date', 'metric_key')

    def __str__(self):
        return f'{self.date} — {self.metric_key} = {self.value}'


class SystemAlert(models.Model):
    """An anomaly flagged by the statistical baseline check (z-score over MetricSnapshot history)."""

    metric_key = models.CharField(max_length=50)
    date = models.DateField()
    value = models.FloatField()
    baseline_mean = models.FloatField()
    baseline_stddev = models.FloatField()
    z_score = models.FloatField()
    created_at = models.DateTimeField(auto_now_add=True)
    acknowledged = models.BooleanField(default=False)

    class Meta:
        verbose_name = 'System Alert'
        verbose_name_plural = 'System Alerts'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.metric_key} on {self.date}: {self.value} (z={self.z_score:.2f})'
