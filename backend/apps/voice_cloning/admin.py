from django.contrib import admin
from .models import VoiceCloneJob


@admin.register(VoiceCloneJob)
class VoiceCloneJobAdmin(admin.ModelAdmin):
    list_display = ('title', 'mode', 'provider', 'status', 'created_by', 'created_at')
    list_filter = ('status', 'mode', 'provider')
    search_fields = ('title',)
    readonly_fields = ('created_at', 'updated_at', 'provider_voice_id')
