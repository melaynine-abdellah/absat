from django.apps import AppConfig


class DubbingConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.dubbing'
    verbose_name = 'Dubbing'

    def ready(self):
        # Reset any jobs left in 'processing' from a previous server run.
        # They lost their worker thread on restart and will never complete.
        try:
            from .models import DubbingJob
            DubbingJob.objects.filter(status=DubbingJob.STATUS_PROCESSING).update(
                status=DubbingJob.STATUS_PENDING,
                error_message='',
            )
        except Exception:
            pass
