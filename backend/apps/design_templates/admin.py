from django.contrib import admin
from .models import DesignTemplate


@admin.register(DesignTemplate)
class DesignTemplateAdmin(admin.ModelAdmin):
    list_display = ['title', 'template_type', 'status', 'created_by', 'usage_count', 'created_at']
    list_filter = ['template_type', 'status', 'created_at']
    search_fields = ['title', 'description', 'tags']
    readonly_fields = ['usage_count', 'created_at', 'updated_at']
    raw_id_fields = ['created_by']
    ordering = ['-created_at']
