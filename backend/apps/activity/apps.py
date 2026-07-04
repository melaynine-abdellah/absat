import logging
import os

from django.apps import AppConfig

logger = logging.getLogger(__name__)


class ActivityConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.activity'
    verbose_name = 'Activity'

    def ready(self):
        from django.conf import settings

        if not getattr(settings, 'ENABLE_SCHEDULER', True):
            return

        # Under `runserver` with autoreload, ready() fires in both the parent
        # watcher and the reloaded child — only the child has RUN_MAIN='true'.
        # Without DEBUG (e.g. production), there is no reloader, so always start.
        if os.environ.get('RUN_MAIN') == 'true' or not settings.DEBUG:
            try:
                from . import scheduler
                scheduler.start()
            except Exception:
                logger.exception('Failed to start admin dashboard scheduler')
