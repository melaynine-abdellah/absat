from django.urls import path
from .views import AdminStatsView, ActivityLogListView, UserActivityView, AIUsageView
from .admin_views import (
    JobQueueView,
    JobRetryView,
    PendingReviewView,
    StorageInsightsView,
    SystemHealthView,
    AIQuotaView,
    ActivityExportView,
    TemplatePermissionMatrixView,
    ProjectKanbanView,
    ProjectStatusUpdateView,
    GlobalSearchView,
    RolePermissionReferenceView,
    NotificationListView,
    NotificationMarkReadView,
    WeeklyReportView,
    ReportConfigView,
    AlertListView,
    AlertAckView,
)

urlpatterns = [
    path('stats/', AdminStatsView.as_view(), name='admin_stats'),
    path('activity/', ActivityLogListView.as_view(), name='admin_activity'),
    path('user-activity/<int:user_id>/', UserActivityView.as_view(), name='user_activity'),
    path('ai-usage/', AIUsageView.as_view(), name='ai_usage'),

    # Job queue
    path('jobs/', JobQueueView.as_view(), name='admin_jobs'),
    path('jobs/<str:job_type>/<int:job_id>/retry/', JobRetryView.as_view(), name='admin_job_retry'),

    # Review inbox
    path('pending-review/', PendingReviewView.as_view(), name='admin_pending_review'),

    # Storage & health
    path('storage/', StorageInsightsView.as_view(), name='admin_storage'),
    path('system-health/', SystemHealthView.as_view(), name='admin_system_health'),

    # AI quotas
    path('ai-usage/quotas/', AIQuotaView.as_view(), name='admin_ai_quotas'),

    # Activity export
    path('activity/export/', ActivityExportView.as_view(), name='admin_activity_export'),

    # Permissions
    path('templates/permissions/', TemplatePermissionMatrixView.as_view(), name='admin_template_permissions'),
    path('roles/', RolePermissionReferenceView.as_view(), name='admin_roles'),

    # Projects kanban
    path('projects/kanban/', ProjectKanbanView.as_view(), name='admin_projects_kanban'),
    path('projects/<int:project_id>/status/', ProjectStatusUpdateView.as_view(), name='admin_project_status'),

    # Global search
    path('search/', GlobalSearchView.as_view(), name='admin_search'),

    # Notifications
    path('notifications/', NotificationListView.as_view(), name='admin_notifications'),
    path('notifications/<int:notification_id>/read/', NotificationMarkReadView.as_view(), name='admin_notification_read'),

    # Reports
    path('reports/weekly/', WeeklyReportView.as_view(), name='admin_weekly_report'),
    path('reports/config/', ReportConfigView.as_view(), name='admin_report_config'),

    # Alerts
    path('alerts/', AlertListView.as_view(), name='admin_alerts'),
    path('alerts/<int:alert_id>/ack/', AlertAckView.as_view(), name='admin_alert_ack'),
]
