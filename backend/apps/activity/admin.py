from django.contrib import admin
from .models import ActivityLog, AIQuota, Notification, ReportConfig, MetricSnapshot, SystemAlert


@admin.register(ActivityLog)
class ActivityLogAdmin(admin.ModelAdmin):
    list_display = ['created_at', 'user', 'action', 'object_type', 'object_id', 'ip_address']
    list_filter = ['action', 'object_type', 'created_at']
    search_fields = ['description', 'user__email', 'user__full_name', 'ip_address']
    readonly_fields = ['user', 'action', 'description', 'object_type', 'object_id', 'ip_address', 'created_at']
    ordering = ['-created_at']

    def has_add_permission(self, request):
        return False  # Logs are created programmatically only

    def has_change_permission(self, request, obj=None):
        return False  # Logs are immutable


@admin.register(AIQuota)
class AIQuotaAdmin(admin.ModelAdmin):
    list_display = ['role', 'transcription_daily_limit', 'translation_daily_limit', 'editorial_daily_limit', 'updated_at']


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ['created_at', 'recipient', 'kind', 'title', 'is_read']
    list_filter = ['kind', 'is_read']
    search_fields = ['title', 'message', 'recipient__email']
    ordering = ['-created_at']


@admin.register(ReportConfig)
class ReportConfigAdmin(admin.ModelAdmin):
    list_display = ['frequency', 'recipient_emails', 'last_sent_at']


@admin.register(MetricSnapshot)
class MetricSnapshotAdmin(admin.ModelAdmin):
    list_display = ['date', 'metric_key', 'value']
    list_filter = ['metric_key', 'date']
    ordering = ['-date']


@admin.register(SystemAlert)
class SystemAlertAdmin(admin.ModelAdmin):
    list_display = ['created_at', 'metric_key', 'date', 'value', 'z_score', 'acknowledged']
    list_filter = ['metric_key', 'acknowledged']
    ordering = ['-created_at']
