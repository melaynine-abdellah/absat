from django.contrib import admin
from .models import TranslationJob


@admin.register(TranslationJob)
class TranslationJobAdmin(admin.ModelAdmin):
    list_display = ['title', 'source_language', 'status', 'created_by', 'created_at']
    list_filter = ['status', 'source_language', 'created_at']
    search_fields = ['title', 'source_text', 'translated_text']
    readonly_fields = ['created_at', 'updated_at']
    raw_id_fields = ['created_by']
    ordering = ['-created_at']
