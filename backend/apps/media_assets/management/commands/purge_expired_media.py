from django.core.management.base import BaseCommand

from apps.media_assets.retention import purge_expired_media, retention_days


class Command(BaseCommand):
    help = (
        'Delete user-uploaded images/videos (media assets + video-editor '
        'uploads) older than MEDIA_RETENTION_DAYS (default 7).'
    )

    def handle(self, *args, **options):
        self.stdout.write(f'Purging media older than {retention_days()} days…')
        result = purge_expired_media(verbose=True)
        self.stdout.write(self.style.SUCCESS(
            f"Done — {result['assets']} media asset(s) and "
            f"{result['editor_files']} editor upload(s) removed."
        ))
