"""AI shorts pipeline orchestrator.

    source (uploaded asset | YouTube URL)
      → transcribe (reuses apps.transcription, faster-whisper large-v3)
      → detect content type + rank viral highlights (OpenRouter LLM)
      → cut + face-aware vertical reframe each highlight (ffmpeg + OpenCV)
      → persist one ShortClip per rendered short

Jobs run on a background thread pool, mirroring transcription/dubbing.
"""
import os
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from django.conf import settings
from django.core.files import File
from django.db import close_old_connections

from apps.transcription.services import transcribe_media
from .clipper import crop_clip
from .highlights import get_highlights
from .models import ShortClip, ShortsJob


_executor = ThreadPoolExecutor(
    max_workers=max(1, int(os.environ.get('SHORTS_MAX_WORKERS', '1'))),
    thread_name_prefix='shorts',
)
_download_lock = threading.Lock()


class ShortsError(RuntimeError):
    pass


# --------------------------------------------------------------------------- #
# Public entry point
# --------------------------------------------------------------------------- #
def enqueue_shorts_job(job_id):
    return _executor.submit(process_shorts_job, job_id)


def process_shorts_job(job_id):
    close_old_connections()
    try:
        job = ShortsJob.objects.select_related('source_asset').get(pk=job_id)
        if job.status not in (ShortsJob.STATUS_PENDING, ShortsJob.STATUS_FAILED):
            return

        ShortsJob.objects.filter(pk=job_id).update(
            status=ShortsJob.STATUS_PROCESSING, error_message=''
        )
        # Clear any clips from a previous failed attempt.
        job.clips.all().delete()

        _run_pipeline(job)

        ShortsJob.objects.filter(pk=job_id).update(
            status=ShortsJob.STATUS_COMPLETED, stage='done', error_message=''
        )
    except Exception as exc:  # noqa: BLE001 — surface failure to the job record
        ShortsJob.objects.filter(pk=job_id).update(
            status=ShortsJob.STATUS_FAILED, error_message=str(exc)
        )
    finally:
        close_old_connections()


# --------------------------------------------------------------------------- #
# Pipeline
# --------------------------------------------------------------------------- #
def _run_pipeline(job):
    _set_stage(job, 'downloading' if job.source_type == ShortsJob.SOURCE_YOUTUBE else 'preparing')
    source_path = _resolve_source(job)

    language = None if job.language in ('', 'auto') else job.language

    # Reuse a transcript stored by a previous (e.g. crashed) run so resuming a
    # job doesn't re-transcribe the whole video — that's the slow part.
    stored = job.transcript if isinstance(job.transcript, dict) else {}
    detected_lang = job.language_detected or (language or '')
    if stored.get('segments'):
        segments = stored['segments']
        duration = float(stored.get('duration') or max(
            (float(s.get('end') or 0.0) for s in segments), default=0.0))
    else:
        _set_stage(job, 'transcribing')
        # Arabic Whisper accuracy matters for clip selection, so Arabic uses a
        # stronger model; other languages stay on the fast default.
        if (language or '') == 'ar':
            model_name = os.environ.get('SHORTS_WHISPER_MODEL_AR', 'medium')
        else:
            model_name = os.environ.get('SHORTS_WHISPER_MODEL', 'small')
        transcription = transcribe_media(Path(source_path), language=language, model_name=model_name)
        segments = transcription.segments or []
        if not segments:
            raise ShortsError(
                'No speech was detected in this video, so no highlights could be generated.'
            )
        duration = max((float(s.get('end') or 0.0) for s in segments), default=0.0)
        detected_lang = transcription.language or (language or '')

    # The free ranking LLM is much stronger at English, so for non-English
    # content we attach an English translation to each segment (timestamps kept).
    # The LLM reads the English to judge virality but writes titles/hooks in the
    # original language — see highlights.build_transcript_text.
    if (detected_lang or '').lower().startswith('ar') and not segments[0].get('text_en'):
        _set_stage(job, 'translating')
        _attach_english(segments)

    transcript = {'duration': duration, 'segments': segments}

    _set_stage(job, 'analyzing')
    result = get_highlights(transcript, num_clips=job.num_clips, llm_fn=_openrouter_llm_fn)
    highlights = result.get('highlights', [])
    if not highlights:
        raise ShortsError('The AI could not find any clip-worthy moments in this video.')

    top = sorted(highlights, key=lambda h: int(h.get('score', 0)), reverse=True)[: job.num_clips]

    ShortsJob.objects.filter(pk=job.id).update(
        content_type=result.get('content_info', {}).get('content_type', ''),
        language_detected=detected_lang,
        duration_seconds=duration,
        transcript=transcript,
    )

    _set_stage(job, 'rendering')
    with tempfile.TemporaryDirectory(prefix='shorts_') as tmp:
        tmp_dir = Path(tmp)
        for idx, h in enumerate(top, start=1):
            clip = ShortClip.objects.create(
                job=job,
                order=idx,
                title=str(h.get('title') or f'Clip {idx}')[:255],
                start_time=float(h.get('start_time') or 0.0),
                end_time=float(h.get('end_time') or 0.0),
                score=_safe_int(h.get('score')),
                hook_sentence=str(h.get('hook_sentence') or ''),
                virality_reason=str(h.get('virality_reason') or ''),
            )
            out_path = tmp_dir / f'short_{idx:02d}.mp4'
            try:
                crop_clip(
                    source_path,
                    clip.start_time,
                    clip.end_time,
                    job.aspect_ratio,
                    str(out_path),
                )
                with out_path.open('rb') as fh:
                    clip.output_file.save(f'short_{job.id}_{idx:02d}.mp4', File(fh), save=True)
            except Exception as exc:  # noqa: BLE001 — one clip failing shouldn't kill the job
                clip.error_message = str(exc)
                clip.save(update_fields=['error_message'])


# --------------------------------------------------------------------------- #
# Source resolution
# --------------------------------------------------------------------------- #
def _resolve_source(job):
    """Return a local filesystem path to the source video."""
    if job.source_type == ShortsJob.SOURCE_YOUTUBE:
        return _download_youtube(job)

    asset = job.source_asset
    if asset is None or not asset.file:
        raise ShortsError('This job has no source video asset attached.')
    is_video = (asset.asset_type == 'video') or (asset.mime_type or '').lower().startswith('video/')
    if not is_video:
        raise ShortsError('The selected media asset is not a video.')
    try:
        path = Path(asset.file.path)
    except NotImplementedError as exc:
        raise ShortsError('Shorts generation requires a locally stored video file.') from exc
    if not path.exists():
        raise ShortsError(f'Source video file not found: {path}')
    return str(path)


def _download_youtube(job):
    # Reuse an already-downloaded source (e.g. when resuming a crashed job).
    if job.source_file:
        try:
            existing = Path(job.source_file.path)
            if existing.exists() and existing.stat().st_size > 0:
                return str(existing)
        except (NotImplementedError, ValueError):
            pass

    try:
        import yt_dlp  # noqa: F401
    except ImportError as exc:
        raise ShortsError('yt-dlp is not installed (needed for YouTube sources).') from exc

    url = (job.youtube_url or '').strip()
    if not url:
        raise ShortsError('No YouTube URL was provided.')

    dest_dir = Path(settings.MEDIA_ROOT) / 'shorts' / 'sources'
    dest_dir.mkdir(parents=True, exist_ok=True)
    out_tmpl = str(dest_dir / f'src_{job.id}.%(ext)s')
    max_height = int(os.environ.get('SHORTS_DOWNLOAD_HEIGHT', '720'))

    ydl_opts = {
        'format': f'bestvideo[height<={max_height}][ext=mp4]+bestaudio[ext=m4a]/'
                  f'best[height<={max_height}][ext=mp4]/best',
        'merge_output_format': 'mp4',
        'outtmpl': out_tmpl,
        'quiet': True,
        'noplaylist': True,
        'restrictfilenames': True,
    }

    import yt_dlp
    # yt-dlp isn't fully thread-safe across concurrent extractors; serialize.
    with _download_lock:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=True)
            downloaded = Path(ydl.prepare_filename(info))

    # merge_output_format may have rewritten the extension to .mp4.
    if not downloaded.exists():
        mp4 = downloaded.with_suffix('.mp4')
        if mp4.exists():
            downloaded = mp4
    if not downloaded.exists():
        raise ShortsError('YouTube download did not produce a video file.')

    rel = downloaded.relative_to(settings.MEDIA_ROOT)
    ShortsJob.objects.filter(pk=job.id).update(source_file=str(rel))
    return str(downloaded)


# --------------------------------------------------------------------------- #
# LLM (OpenRouter) — reuses the platform's configured key/model
# --------------------------------------------------------------------------- #
def _openrouter_llm_fn(prompt: str) -> str:
    try:
        from openai import OpenAI
    except ImportError as exc:
        raise ShortsError('openai package is not installed. Run: pip install openai') from exc

    api_key = getattr(settings, 'OPENROUTER_API_KEY', '')
    if not api_key:
        raise ShortsError('OPENROUTER_API_KEY is not configured (needed for highlight ranking).')
    model = getattr(settings, 'OPENROUTER_MODEL', 'openai/gpt-oss-120b:free')

    client = OpenAI(api_key=api_key, base_url='https://openrouter.ai/api/v1')
    resp = client.chat.completions.create(
        model=model,
        temperature=0.4,
        messages=[{'role': 'user', 'content': prompt}],
    )
    return (resp.choices[0].message.content or '').strip()


def _safe_int(value):
    try:
        return max(0, min(100, int(float(value))))
    except (TypeError, ValueError):
        return 0


def _set_stage(job, stage):
    """Persist a coarse progress label so the UI can show what's happening."""
    try:
        ShortsJob.objects.filter(pk=job.id).update(stage=stage)
    except Exception:  # noqa: BLE001 — progress is best-effort, never fatal
        pass


def _attach_english(segments):
    """Translate each segment's text to English in place (adds 'text_en').

    Lets the ranking LLM understand non-English content far better. Best-effort:
    on any failure the segment simply keeps its original text.
    """
    try:
        from deep_translator import GoogleTranslator
    except ImportError:
        return

    texts = [(s.get('text') or '').strip() for s in segments]
    try:
        translator = GoogleTranslator(source='auto', target='en')
        # translate_batch is far fewer round-trips than per-segment calls.
        translated = translator.translate_batch([t or ' ' for t in texts])
    except Exception:  # noqa: BLE001
        translated = None

    if not translated or len(translated) != len(segments):
        return
    for seg, en in zip(segments, translated):
        if en and en.strip():
            seg['text_en'] = en.strip()
