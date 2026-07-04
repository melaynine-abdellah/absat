from django.contrib import admin
from .models import MediaAsset


@admin.register(MediaAsset)
class MediaAssetAdmin(admin.ModelAdmin):
    list_display = ['title', 'asset_type', 'mime_type', 'file_size', 'status', 'uploaded_by', 'created_at']
    list_filter = ['asset_type', 'status', 'created_at']
    search_fields = ['title', 'description', 'mime_type']
    readonly_fields = ['asset_type', 'file_size', 'mime_type', 'created_at', 'updated_at']
    raw_id_fields = ['uploaded_by']
    ordering = ['-created_at']
