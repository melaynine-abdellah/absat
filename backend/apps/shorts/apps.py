import os

from django.apps import AppConfig


class ShortsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.shorts'
    verbose_name = 'AI Shorts Generator'

    def ready(self):
        # Resume jobs left mid-flight by a server restart: reset PROCESSING back
        # to PENDING and re-enqueue every pending job (the frontend polls forever
        # otherwise). Gated on RUN_MAIN so this only fires inside the live
        # runserver worker — never during management commands or ad-hoc scripts
        # (which exit quickly and would race the background thread on shutdown).
        if os.environ.get('RUN_MAIN') != 'true':
            return
        try:
            from .models import ShortsJob
            from .services import enqueue_shorts_job

            ShortsJob.objects.filter(status=ShortsJob.STATUS_PROCESSING).update(
                status=ShortsJob.STATUS_PENDING
            )
            for job_id in ShortsJob.objects.filter(
                status=ShortsJob.STATUS_PENDING
            ).values_list('id', flat=True):
                enqueue_shorts_job(job_id)
        except Exception:
            pass
