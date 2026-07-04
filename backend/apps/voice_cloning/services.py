"""Background runner for voice-cloning jobs."""

import os
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from django.core.files import File
from django.db import close_old_connections

from .models import VoiceCloneJob
from .providers import get_provider, VoiceCloneError


_executor = ThreadPoolExecutor(
    max_workers=max(1, int(os.environ.get('VOICE_CLONE_MAX_WORKERS', '2'))),
    thread_name_prefix='voice_clone',
)


def enqueue_voice_clone_job(job_id):
    return _executor.submit(process_voice_clone_job, job_id)


def process_voice_clone_job(job_id):
    close_old_connections()
    try:
        job = VoiceCloneJob.objects.select_related('reference_asset', 'source_asset').get(pk=job_id)
        if job.status not in (VoiceCloneJob.STATUS_PENDING, VoiceCloneJob.STATUS_FAILED):
            return

        VoiceCloneJob.objects.filter(pk=job_id).update(
            status=VoiceCloneJob.STATUS_PROCESSING, error_message='',
        )

        provider = get_provider(job.provider)
        reference_path = _local_path(job.reference_asset, 'reference')

        with tempfile.TemporaryDirectory(prefix='voiceclone_') as tmp:
            out_path = Path(tmp) / 'output.mp3'

            if job.mode == VoiceCloneJob.MODE_TTS:
                provider.clone_tts(reference_path, job.text, job.language or 'ar', out_path)
            else:
                source_path = _local_path(job.source_asset, 'source')
                provider.clone_convert(reference_path, source_path, out_path)

            if not out_path.exists() or out_path.stat().st_size == 0:
                raise VoiceCloneError('Provider returned no audio output.')

            with out_path.open('rb') as fh:
                VoiceCloneJob.objects.get(pk=job_id).output_file.save(
                    f'voiceclone_{job_id}.mp3', File(fh), save=True,
                )

        VoiceCloneJob.objects.filter(pk=job_id).update(
            status=VoiceCloneJob.STATUS_COMPLETED, error_message='',
        )
    except Exception as exc:  # noqa: BLE001
        VoiceCloneJob.objects.filter(pk=job_id).update(
            status=VoiceCloneJob.STATUS_FAILED, error_message=str(exc),
        )
    finally:
        close_old_connections()


def _local_path(asset, label):
    if asset is None:
        raise VoiceCloneError(f'Missing {label} audio asset.')
    if not asset.file:
        raise VoiceCloneError(f'{label.capitalize()} asset has no file attached.')
    try:
        path = Path(asset.file.path)
    except NotImplementedError as exc:
        raise VoiceCloneError(f'{label.capitalize()} audio must be stored locally.') from exc
    if not path.exists():
        raise VoiceCloneError(f'{label.capitalize()} file not found: {path}')
    return path
