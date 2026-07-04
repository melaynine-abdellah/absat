from django.contrib import admin
from .models import DubbingJob


@admin.register(DubbingJob)
class DubbingJobAdmin(admin.ModelAdmin):
    list_display = ('title', 'target_language', 'status', 'created_by', 'created_at')
    list_filter = ('status', 'target_language', 'source_language')
    search_fields = ('title',)
    readonly_fields = ('segments', 'language_detected', 'created_at', 'updated_at')
