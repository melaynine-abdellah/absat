from django.contrib import admin
from .models import TranscriptionJob


@admin.register(TranscriptionJob)
class TranscriptionJobAdmin(admin.ModelAdmin):
    list_display = ['title', 'status', 'language_detected', 'created_by', 'created_at']
    list_filter = ['status', 'language_detected', 'created_at']
    search_fields = ['title', 'result_text', 'language_detected']
    readonly_fields = ['created_at', 'updated_at']
    raw_id_fields = ['created_by', 'media_asset']
    ordering = ['-created_at']
