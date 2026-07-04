from django.apps import AppConfig


class VoiceCloningConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.voice_cloning'
    verbose_name = 'Voice Cloning'

    def ready(self):
        # Reset jobs left mid-flight by a previous server run.
        try:
            from .models import VoiceCloneJob
            VoiceCloneJob.objects.filter(status=VoiceCloneJob.STATUS_PROCESSING).update(
                status=VoiceCloneJob.STATUS_PENDING, error_message='',
            )
        except Exception:
            pass
