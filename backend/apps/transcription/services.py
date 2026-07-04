import json
import os
import shutil
import subprocess
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

from django.db import close_old_connections

from .models import TranscriptionJob


SUPPORTED_LANGUAGE_HINTS = {
    None: None,
    '': None,
    'auto': None,
    'ar': 'ar',
    'arabic': 'ar',
    'fr': 'fr',
    'french': 'fr',
    'en': 'en',
    'english': 'en',
}

AUDIO_VIDEO_TYPES = {'audio', 'video'}

_executor = ThreadPoolExecutor(
    max_workers=max(1, int(os.environ.get('TRANSCRIPTION_MAX_WORKERS', '1'))),
    thread_name_prefix='transcription',
)
_model_lock = threading.Lock()
_faster_whisper_model = None
_faster_whisper_model_name = None
_openai_whisper_model = None
_openai_whisper_model_name = None


class MissingTranscriptionBackend(RuntimeError):
    """Raised when a local transcription engine is not available."""


@dataclass
class TranscriptionResult:
    text: str
    language: str = ''
    segments: list = None

    def __post_init__(self):
        if self.segments is None:
            self.segments = []


def normalize_language_hint(language):
    key = (language or '').strip().lower() if isinstance(language, str) else language
    if key not in SUPPORTED_LANGUAGE_HINTS:
        supported = ', '.join(sorted(k for k in SUPPORTED_LANGUAGE_HINTS if k))
        raise ValueError(f'Unsupported transcription language "{language}". Use one of: {supported}.')
    return SUPPORTED_LANGUAGE_HINTS[key]


def enqueue_transcription_job(job_id, language=None):
    language_hint = normalize_language_hint(language)
    return _executor.submit(process_transcription_job, job_id, language_hint)


def process_transcription_job(job_id, language=None):
    close_old_connections()
    try:
        job = TranscriptionJob.objects.select_related('media_asset').get(pk=job_id)
        if job.status not in (TranscriptionJob.STATUS_PENDING, TranscriptionJob.STATUS_FAILED):
            return

        TranscriptionJob.objects.filter(pk=job_id).update(
            status=TranscriptionJob.STATUS_PROCESSING,
            error_message='',
        )

        media_path = get_local_media_path(job)
        result = transcribe_media(media_path, language=language)

        TranscriptionJob.objects.filter(pk=job_id).update(
            status=TranscriptionJob.STATUS_COMPLETED,
            result_text=result.text,
            segments=result.segments,
            language_detected=result.language or language or '',
            error_message='',
        )
    except Exception as exc:
        TranscriptionJob.objects.filter(pk=job_id).update(
            status=TranscriptionJob.STATUS_FAILED,
            error_message=str(exc),
        )
    finally:
        close_old_connections()


def get_local_media_path(job):
    asset = job.media_asset
    if asset is None:
        raise ValueError('Transcription job is not attached to a media asset.')

    if not _is_audio_or_video(asset):
        raise ValueError('Only audio and video media assets can be transcribed.')

    if not asset.file:
        raise ValueError('Media asset does not have a file attached.')

    try:
        media_path = Path(asset.file.path)
    except NotImplementedError as exc:
        raise ValueError('Transcription requires a locally stored media file.') from exc

    if not media_path.exists():
        raise FileNotFoundError(f'Media file not found: {media_path}')

    return media_path


def transcribe_media(media_path, language=None, model_name=None):
    language_hint = normalize_language_hint(language)
    with tempfile.TemporaryDirectory(prefix='transcription_') as temp_dir:
        wav_path = Path(temp_dir) / 'audio.wav'
        extract_audio_to_wav(media_path, wav_path)
        return transcribe_wav(wav_path, language=language_hint, model_name=model_name)


def extract_audio_to_wav(media_path, wav_path):
    ffmpeg_binary = os.environ.get('FFMPEG_BINARY') or shutil.which('ffmpeg')
    if not ffmpeg_binary:
        raise MissingTranscriptionBackend('ffmpeg is required to read audio/video files locally.')

    command = [
        ffmpeg_binary,
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-i',
        str(media_path),
        '-vn',
        '-ac',
        '1',
        '-ar',
        '16000',
        '-f',
        'wav',
        str(wav_path),
    ]
    timeout = int(os.environ.get('TRANSCRIPTION_FFMPEG_TIMEOUT_SECONDS', '1800'))
    completed = subprocess.run(command, capture_output=True, text=True, timeout=timeout)
    if completed.returncode != 0:
        message = completed.stderr.strip() or 'ffmpeg could not extract audio from this media file.'
        raise RuntimeError(message)


def transcribe_wav(wav_path, language=None, model_name=None):
    engine = os.environ.get('TRANSCRIPTION_ENGINE', 'auto').strip().lower()
    candidates = _engine_candidates(engine)
    errors = []

    for candidate in candidates:
        try:
            if candidate == 'faster_whisper':
                return _transcribe_with_faster_whisper(wav_path, language, model_name)
            if candidate == 'openai_whisper':
                return _transcribe_with_openai_whisper(wav_path, language)
            if candidate == 'whisper_cpp':
                return _transcribe_with_whisper_cpp(wav_path, language)
        except MissingTranscriptionBackend as exc:
            errors.append(str(exc))
            if engine != 'auto':
                break
        except Exception as exc:
            errors.append(f'{candidate}: {exc}')
            if engine != 'auto':
                break

    detail = ' '.join(errors) if errors else 'No local transcription backend was configured.'
    raise MissingTranscriptionBackend(
        'No local transcription model is available. Install faster-whisper/openai-whisper '
        'in the backend environment, or set WHISPER_CPP_BINARY and WHISPER_CPP_MODEL. '
        f'{detail}'
    )


def _engine_candidates(engine):
    if engine in ('', 'auto'):
        return ('faster_whisper', 'openai_whisper', 'whisper_cpp')
    if engine in ('faster_whisper', 'openai_whisper', 'whisper_cpp'):
        return (engine,)
    raise ValueError('TRANSCRIPTION_ENGINE must be auto, faster_whisper, openai_whisper, or whisper_cpp.')


def _transcribe_with_faster_whisper(wav_path, language, model_name=None):
    try:
        from faster_whisper import WhisperModel
    except ImportError as exc:
        raise MissingTranscriptionBackend('Python package faster-whisper is not installed.') from exc

    model = _get_faster_whisper_model(WhisperModel, model_name)
    beam_size = int(os.environ.get('TRANSCRIPTION_BEAM_SIZE', '5'))
    # VAD trims non-speech (music/silence) that small models hallucinate into
    # garbage; conditioning on prior text keeps Arabic sentences coherent.
    raw_segments, info = model.transcribe(
        str(wav_path),
        language=language,
        task='transcribe',
        beam_size=beam_size,
        vad_filter=_env_flag('TRANSCRIPTION_VAD', default=True),
        vad_parameters={'min_silence_duration_ms': 500},
        condition_on_previous_text=_env_flag('TRANSCRIPTION_CONDITION_ON_PREV', default=True),
        temperature=0,
    )
    segment_list = [
        {'start': round(s.start, 2), 'end': round(s.end, 2), 'text': s.text.strip()}
        for s in raw_segments
    ]
    text = ' '.join(s['text'] for s in segment_list).strip()
    return TranscriptionResult(
        text=text,
        language=getattr(info, 'language', '') or language or '',
        segments=segment_list,
    )


def _get_faster_whisper_model(whisper_model_class, model_name=None):
    global _faster_whisper_model
    global _faster_whisper_model_name

    model_name = model_name or os.environ.get('TRANSCRIPTION_MODEL', 'base')
    device = os.environ.get('TRANSCRIPTION_DEVICE', 'cpu')
    compute_type = os.environ.get('TRANSCRIPTION_COMPUTE_TYPE', 'int8')
    local_files_only = _env_flag('TRANSCRIPTION_LOCAL_FILES_ONLY', default=True)

    with _model_lock:
        if _faster_whisper_model is None or _faster_whisper_model_name != model_name:
            _faster_whisper_model = whisper_model_class(
                model_name,
                device=device,
                compute_type=compute_type,
                local_files_only=local_files_only,
            )
            _faster_whisper_model_name = model_name
    return _faster_whisper_model


def _transcribe_with_openai_whisper(wav_path, language):
    try:
        import whisper
    except ImportError as exc:
        raise MissingTranscriptionBackend('Python package openai-whisper is not installed.') from exc

    if not hasattr(whisper, 'load_model'):
        raise MissingTranscriptionBackend('Installed whisper package does not expose load_model().')

    model = _get_openai_whisper_model(whisper)
    device = os.environ.get('TRANSCRIPTION_DEVICE', 'cpu')
    result = model.transcribe(
        str(wav_path),
        language=language,
        task='transcribe',
        fp16=device != 'cpu',
    )
    return TranscriptionResult(
        text=(result.get('text') or '').strip(),
        language=result.get('language') or language or '',
    )


def _get_openai_whisper_model(whisper_module):
    global _openai_whisper_model
    global _openai_whisper_model_name

    model_name = os.environ.get('TRANSCRIPTION_MODEL', 'base')
    device = os.environ.get('TRANSCRIPTION_DEVICE', 'cpu')

    with _model_lock:
        if _openai_whisper_model is None or _openai_whisper_model_name != model_name:
            _openai_whisper_model = whisper_module.load_model(model_name, device=device)
            _openai_whisper_model_name = model_name
    return _openai_whisper_model


def _transcribe_with_whisper_cpp(wav_path, language):
    binary = _resolve_whisper_cpp_binary()
    model_path = os.environ.get('WHISPER_CPP_MODEL') or os.environ.get('TRANSCRIPTION_MODEL')
    if not model_path:
        raise MissingTranscriptionBackend('WHISPER_CPP_MODEL must point to a local whisper.cpp model file.')
    if not Path(model_path).exists():
        raise MissingTranscriptionBackend(f'whisper.cpp model file not found: {model_path}')

    output_base = wav_path.with_suffix('')
    command = [
        binary,
        '-m',
        str(model_path),
        '-f',
        str(wav_path),
        '-of',
        str(output_base),
        '-otxt',
        '-oj',
        '-l',
        language or 'auto',
    ]
    timeout = int(os.environ.get('TRANSCRIPTION_MODEL_TIMEOUT_SECONDS', '3600'))
    completed = subprocess.run(command, capture_output=True, text=True, timeout=timeout)
    if completed.returncode != 0:
        raise RuntimeError(completed.stderr.strip() or completed.stdout.strip() or 'whisper.cpp failed.')

    json_path = output_base.with_suffix('.json')
    text_path = output_base.with_suffix('.txt')

    if json_path.exists():
        result = _parse_whisper_cpp_json(json_path)
        if result.text:
            return result

    text = text_path.read_text(encoding='utf-8').strip() if text_path.exists() else completed.stdout.strip()
    return TranscriptionResult(text=text, language=language or '')


def _resolve_whisper_cpp_binary():
    configured = os.environ.get('WHISPER_CPP_BINARY')
    if configured:
        if Path(configured).exists():
            return configured
        raise MissingTranscriptionBackend(f'WHISPER_CPP_BINARY not found: {configured}')

    for binary_name in ('whisper-cli', 'whisper-cpp', 'main'):
        binary = shutil.which(binary_name)
        if binary:
            return binary

    raise MissingTranscriptionBackend('whisper.cpp binary was not found.')


def _parse_whisper_cpp_json(json_path):
    data = json.loads(json_path.read_text(encoding='utf-8'))
    language = data.get('language') or data.get('result', {}).get('language') or ''

    if isinstance(data.get('text'), str):
        return TranscriptionResult(text=data['text'].strip(), language=language)

    pieces = []
    for item in data.get('transcription', []):
        if isinstance(item, dict):
            pieces.append((item.get('text') or '').strip())
        elif isinstance(item, str):
            pieces.append(item.strip())

    return TranscriptionResult(text=' '.join(piece for piece in pieces if piece), language=language)


def _is_audio_or_video(asset):
    if asset.asset_type in AUDIO_VIDEO_TYPES:
        return True
    mime_type = (asset.mime_type or '').lower()
    return mime_type.startswith('audio/') or mime_type.startswith('video/')


def _env_flag(name, default=False):
    value = os.environ.get(name)
    if value is None:
        return default
    return value.strip().lower() in ('1', 'true', 'yes', 'on')
