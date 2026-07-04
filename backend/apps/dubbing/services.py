"""
Full dubbing pipeline.

    source media → extract audio → transcribe (faster-whisper, with timestamps)
                 → translate each segment (deep-translator)
                 → synthesize speech per segment (edge-tts)
                 → time-align + concatenate the dubbed track
                 → mux onto the original video (or export audio) + write an .srt

Heavy lifting (Whisper, ffmpeg) is reused from the transcription app where
possible. Jobs run on a background thread pool, mirroring transcription.
"""

import asyncio
import os
import shutil
import subprocess
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from django.core.files import File
from django.db import close_old_connections

from apps.transcription.services import (
    extract_audio_to_wav,
    get_local_media_path,
    transcribe_media,
)
from .models import DubbingJob


# Default Edge-TTS voice per target language.
DEFAULT_VOICES = {
    'ar': 'ar-SA-HamedNeural',
    'fr': 'fr-FR-DeniseNeural',
    'en': 'en-US-AriaNeural',
}

_executor = ThreadPoolExecutor(
    max_workers=max(1, int(os.environ.get('DUBBING_MAX_WORKERS', '1'))),
    thread_name_prefix='dubbing',
)
_ffmpeg_lock = threading.Lock()


class MissingDubbingBackend(RuntimeError):
    """Raised when a required dubbing dependency is unavailable."""


# --------------------------------------------------------------------------- #
# Public entry point
# --------------------------------------------------------------------------- #
def enqueue_dubbing_job(job_id):
    return _executor.submit(process_dubbing_job, job_id)


def process_dubbing_job(job_id):
    close_old_connections()
    try:
        job = DubbingJob.objects.select_related('media_asset').get(pk=job_id)
        if job.status not in (DubbingJob.STATUS_PENDING, DubbingJob.STATUS_FAILED):
            return

        DubbingJob.objects.filter(pk=job_id).update(
            status=DubbingJob.STATUS_PROCESSING,
            error_message='',
        )

        _run_pipeline(job)
    except Exception as exc:  # noqa: BLE001 — surface any failure to the job record
        DubbingJob.objects.filter(pk=job_id).update(
            status=DubbingJob.STATUS_FAILED,
            error_message=str(exc),
        )
    finally:
        close_old_connections()


# --------------------------------------------------------------------------- #
# Pipeline
# --------------------------------------------------------------------------- #
def _run_pipeline(job):
    asset = job.media_asset
    media_path = get_local_media_path(job)  # validates audio/video + existence
    is_video = (asset.asset_type == 'video') or (asset.mime_type or '').lower().startswith('video/')

    source_lang = None if job.source_language in ('', 'auto') else job.source_language
    target_lang = job.target_language
    voice = job.voice or DEFAULT_VOICES.get(target_lang, DEFAULT_VOICES['ar'])

    # 1. Transcribe with timestamps (reuses the transcription app's faster-whisper path).
    transcription = transcribe_media(media_path, language=source_lang)
    raw_segments = transcription.segments or []
    if not raw_segments:
        # Fall back to a single segment spanning the whole clip.
        raw_segments = [{'start': 0.0, 'end': 0.0, 'text': transcription.text}]

    detected = transcription.language or source_lang or ''

    # 2. Translate each segment.
    segments = _translate_segments(raw_segments, detected or source_lang, target_lang)

    DubbingJob.objects.filter(pk=job.id).update(
        segments=segments,
        language_detected=detected,
    )

    with tempfile.TemporaryDirectory(prefix='dubbing_') as tmp:
        tmp_dir = Path(tmp)

        # 3. Synthesize speech for each translated segment.
        clips = _synthesize_segments(segments, voice, tmp_dir)

        # 4. Build a single time-aligned dubbed audio track.
        dubbed_audio = tmp_dir / 'dubbed.wav'
        total_duration = max((s['end'] for s in segments), default=0.0)
        _assemble_track(clips, dubbed_audio, total_duration, tmp_dir)

        # 5. Mux onto the original video, or export the audio directly.
        if is_video:
            output_path = tmp_dir / 'dubbed_output.mp4'
            _mux_audio_into_video(media_path, dubbed_audio, output_path)
            output_name = f'dubbed_{job.id}.mp4'
        else:
            output_path = tmp_dir / 'dubbed_output.m4a'
            _encode_audio(dubbed_audio, output_path)
            output_name = f'dubbed_{job.id}.m4a'

        # 6. Generate subtitles (.srt).
        srt_path = tmp_dir / 'subtitles.srt'
        _write_srt(segments, srt_path)

        # Persist artifacts onto the job.
        with output_path.open('rb') as fh:
            DubbingJob.objects.get(pk=job.id).output_file.save(output_name, File(fh), save=True)
        with srt_path.open('rb') as fh:
            DubbingJob.objects.get(pk=job.id).subtitle_file.save(
                f'dubbed_{job.id}.srt', File(fh), save=True
            )

    DubbingJob.objects.filter(pk=job.id).update(
        status=DubbingJob.STATUS_COMPLETED,
        error_message='',
    )


# --------------------------------------------------------------------------- #
# Step 2 — translation
# --------------------------------------------------------------------------- #
def _translate_segments(raw_segments, source_lang, target_lang):
    try:
        from deep_translator import GoogleTranslator
    except ImportError as exc:
        raise MissingDubbingBackend('Python package deep-translator is not installed.') from exc

    src = source_lang if source_lang in ('ar', 'fr', 'en') else 'auto'
    translator = GoogleTranslator(source=src, target=target_lang)

    out = []
    for seg in raw_segments:
        original = (seg.get('text') or '').strip()
        translated = ''
        if original:
            try:
                translated = translator.translate(original) or ''
            except Exception:  # noqa: BLE001 — keep original on a single-segment failure
                translated = ''
        out.append({
            'start': float(seg.get('start') or 0.0),
            'end': float(seg.get('end') or 0.0),
            'original': original,
            'translated': translated.strip(),
        })
    return out


# --------------------------------------------------------------------------- #
# Step 3 — TTS (Edge-TTS)
# --------------------------------------------------------------------------- #
def _synthesize_segments(segments, voice, tmp_dir):
    """Return a list of {start, end, path} for each synthesized, length-fitted clip."""
    try:
        import edge_tts  # noqa: F401
    except ImportError as exc:
        raise MissingDubbingBackend(
            'Python package edge-tts is not installed. Run: pip install edge-tts'
        ) from exc

    clips = []
    for idx, seg in enumerate(segments):
        text = seg.get('translated') or ''
        if not text:
            continue

        raw_mp3 = tmp_dir / f'seg_{idx:04d}.mp3'
        _edge_tts_to_file(text, voice, raw_mp3)
        if not raw_mp3.exists() or raw_mp3.stat().st_size == 0:
            continue

        # Time slot = gap until the next segment starts, not just this segment's
        # own span. Arabic dubs run longer than the source, so borrowing the
        # natural pause after a segment avoids aggressive speed-up (which is what
        # made the voice sound robotic).
        start = float(seg['start'])
        next_start = float(segments[idx + 1]['start']) if idx + 1 < len(segments) else float(seg['end'])
        slot = max(float(seg['end']) - start, next_start - start)

        fitted_wav = tmp_dir / f'seg_{idx:04d}.wav'
        _fit_clip_duration(raw_mp3, fitted_wav, slot)

        clips.append({'start': start, 'path': fitted_wav})
    return clips


def _edge_tts_to_file(text, voice, out_path):
    import edge_tts

    async def _run():
        communicate = edge_tts.Communicate(text, voice)
        await communicate.save(str(out_path))

    asyncio.run(_run())


def _fit_clip_duration(src_mp3, dst_wav, slot_seconds):
    """
    Convert to wav and, when the synthesized clip is longer than its time slot,
    speed it up (atempo) so segments don't overrun each other. Never slows audio
    down — a shorter clip just leaves a natural pause.
    """
    clip_len = _probe_duration(src_mp3)
    filters = ['aresample=44100']

    # Only nudge the tempo, and gently. Heavy compression is what turns natural
    # neural speech into chipmunk/robotic audio, so cap the speed-up low and let
    # a slightly-too-long clip overrun into the following pause instead.
    max_ratio = float(os.environ.get('DUBBING_MAX_SPEEDUP', '1.5'))
    if slot_seconds > 0.3 and clip_len > slot_seconds + 0.15:
        ratio = min(clip_len / slot_seconds, max_ratio)
        if ratio > 1.01:
            for factor in _atempo_chain(ratio):
                filters.append(f'atempo={factor:.4f}')

    _run_ffmpeg([
        '-i', str(src_mp3),
        '-af', ','.join(filters),
        '-ac', '2', '-ar', '44100',
        str(dst_wav),
    ])


def _atempo_chain(ratio):
    ratio = max(1.0, min(ratio, 4.0))  # cap aggressive compression at 4x
    factors = []
    remaining = ratio
    while remaining > 2.0:
        factors.append(2.0)
        remaining /= 2.0
    factors.append(remaining)
    return factors


# --------------------------------------------------------------------------- #
# Step 4 — assemble the dubbed track
# --------------------------------------------------------------------------- #
def _assemble_track(clips, out_wav, total_duration, tmp_dir):
    """Lay each clip onto a silent base track at its start offset, then mix."""
    base_len = max(total_duration, 0.1) + 1.0

    if not clips:
        # No speech — produce a short silent track so muxing still succeeds.
        _run_ffmpeg([
            '-f', 'lavfi', '-i', f'anullsrc=channel_layout=stereo:sample_rate=44100',
            '-t', f'{base_len:.3f}',
            str(out_wav),
        ])
        return

    inputs = ['-f', 'lavfi', '-i', f'anullsrc=channel_layout=stereo:sample_rate=44100']
    filter_parts = []
    amix_labels = ['[base]']
    filter_parts.append(f'[0:a]atrim=duration={base_len:.3f}[base]')

    for i, clip in enumerate(clips, start=1):
        inputs += ['-i', str(clip['path'])]
        delay_ms = int(round(clip['start'] * 1000))
        filter_parts.append(f'[{i}:a]adelay={delay_ms}|{delay_ms}[d{i}]')
        amix_labels.append(f'[d{i}]')

    n = len(amix_labels)
    filter_parts.append(
        ''.join(amix_labels)
        + f'amix=inputs={n}:duration=longest:normalize=0[out]'
    )

    _run_ffmpeg(
        inputs
        + ['-filter_complex', ';'.join(filter_parts), '-map', '[out]',
           '-ac', '2', '-ar', '44100', str(out_wav)]
    )


# --------------------------------------------------------------------------- #
# Step 5 — mux / encode output
# --------------------------------------------------------------------------- #
def _mux_audio_into_video(video_path, audio_path, out_path):
    """Replace the original audio track with the dubbed one, copying video."""
    _run_ffmpeg([
        '-i', str(video_path),
        '-i', str(audio_path),
        '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'copy',
        '-c:a', 'aac', '-b:a', '192k',
        '-shortest',
        str(out_path),
    ])


def _encode_audio(audio_path, out_path):
    _run_ffmpeg([
        '-i', str(audio_path),
        '-c:a', 'aac', '-b:a', '192k',
        str(out_path),
    ])


# --------------------------------------------------------------------------- #
# Step 6 — subtitles
# --------------------------------------------------------------------------- #
def _write_srt(segments, srt_path):
    lines = []
    index = 1
    for seg in segments:
        text = (seg.get('translated') or seg.get('original') or '').strip()
        if not text:
            continue
        lines.append(str(index))
        lines.append(f'{_srt_time(seg["start"])} --> {_srt_time(seg["end"])}')
        lines.append(text)
        lines.append('')
        index += 1
    srt_path.write_text('\n'.join(lines), encoding='utf-8')


def _srt_time(seconds):
    seconds = max(0.0, float(seconds))
    millis = int(round(seconds * 1000))
    hours, millis = divmod(millis, 3_600_000)
    minutes, millis = divmod(millis, 60_000)
    secs, millis = divmod(millis, 1000)
    return f'{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}'


# --------------------------------------------------------------------------- #
# ffmpeg helpers
# --------------------------------------------------------------------------- #
def _ffmpeg_binary():
    binary = os.environ.get('FFMPEG_BINARY') or shutil.which('ffmpeg')
    if not binary:
        raise MissingDubbingBackend('ffmpeg is required for dubbing but was not found on PATH.')
    return binary


def _ffprobe_binary():
    return os.environ.get('FFPROBE_BINARY') or shutil.which('ffprobe')


def _run_ffmpeg(args):
    command = [_ffmpeg_binary(), '-hide_banner', '-loglevel', 'error', '-y', *args]
    timeout = int(os.environ.get('DUBBING_FFMPEG_TIMEOUT_SECONDS', '3600'))
    with _ffmpeg_lock:
        completed = subprocess.run(command, capture_output=True, text=True, timeout=timeout)
    if completed.returncode != 0:
        raise RuntimeError(completed.stderr.strip() or 'ffmpeg command failed during dubbing.')


def _probe_duration(path):
    ffprobe = _ffprobe_binary()
    if not ffprobe:
        return 0.0
    try:
        completed = subprocess.run(
            [ffprobe, '-v', 'error', '-show_entries', 'format=duration',
             '-of', 'default=noprint_wrappers=1:nokey=1', str(path)],
            capture_output=True, text=True, timeout=120,
        )
        return float(completed.stdout.strip() or 0.0)
    except Exception:  # noqa: BLE001
        return 0.0
