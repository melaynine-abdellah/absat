from django.contrib import admin
from .models import Project


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ['title', 'content_type', 'status', 'owner', 'created_at', 'updated_at']
    list_filter = ['status', 'content_type', 'created_at']
    search_fields = ['title', 'description', 'notes']
    readonly_fields = ['created_at', 'updated_at']
    raw_id_fields = ['owner', 'template']
    filter_horizontal = ['media_assets']
    ordering = ['-updated_at']
