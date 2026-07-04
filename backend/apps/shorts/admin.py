from django.contrib import admin

from .models import ShortClip, ShortsJob


class ShortClipInline(admin.TabularInline):
    model = ShortClip
    extra = 0
    readonly_fields = ('order', 'title', 'start_time', 'end_time', 'score', 'output_file')


@admin.register(ShortsJob)
class ShortsJobAdmin(admin.ModelAdmin):
    list_display = ('title', 'source_type', 'status', 'num_clips', 'created_by', 'created_at')
    list_filter = ('status', 'source_type', 'created_at')
    search_fields = ('title', 'youtube_url')
    readonly_fields = ('created_at', 'updated_at', 'content_type', 'language_detected', 'duration_seconds')
    inlines = [ShortClipInline]


@admin.register(ShortClip)
class ShortClipAdmin(admin.ModelAdmin):
    list_display = ('title', 'job', 'order', 'score', 'start_time', 'end_time')
    list_filter = ('job',)
