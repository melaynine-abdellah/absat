from django.apps import AppConfig


class TranscriptionConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.transcription'
    verbose_name = 'Transcription'

    def ready(self):
        # Reset any jobs left in 'processing' from a previous server run.
        # They lost their worker thread on restart and will never complete.
        try:
            from .models import TranscriptionJob
            TranscriptionJob.objects.filter(status=TranscriptionJob.STATUS_PROCESSING).update(
                status=TranscriptionJob.STATUS_PENDING,
                error_message='',
            )
        except Exception:
            pass
