"""
Live translation — process one short audio chunk at a time.

The browser streams ~4s chunks; each is transcribed (faster-whisper) and
translated (deep-translator) synchronously, then returned. Stateless: no job
records, no persistence. Reuses the transcription app's ffmpeg + Whisper plumbing.
"""

import tempfile
from pathlib import Path

from apps.transcription.services import (
    extract_audio_to_wav,
    transcribe_wav,
    normalize_language_hint,
)


SUPPORTED_TARGETS = ('ar', 'fr', 'en')


def translate_chunk(uploaded_file, source_language=None, target_language='ar'):
    """
    uploaded_file — a Django UploadedFile (webm/ogg/wav/mp4 audio chunk).
    Returns {'original': str, 'translated': str, 'language_detected': str}.
    """
    source_hint = normalize_language_hint(source_language)
    target = (target_language or 'ar').strip().lower()
    if target not in SUPPORTED_TARGETS:
        raise ValueError(f'target_language must be one of {", ".join(SUPPORTED_TARGETS)}.')

    with tempfile.TemporaryDirectory(prefix='live_') as tmp:
        tmp_dir = Path(tmp)
        # Persist the raw chunk to disk so ffmpeg can read it.
        suffix = _guess_suffix(uploaded_file)
        raw_path = tmp_dir / f'chunk{suffix}'
        with raw_path.open('wb') as fh:
            for piece in uploaded_file.chunks():
                fh.write(piece)

        wav_path = tmp_dir / 'chunk.wav'
        extract_audio_to_wav(raw_path, wav_path)

        result = transcribe_wav(wav_path, language=source_hint)
        original = (result.text or '').strip()
        detected = result.language or source_hint or ''

        if not original:
            return {'original': '', 'translated': '', 'language_detected': detected}

        translated = _translate(original, detected or source_hint, target)
        return {'original': original, 'translated': translated, 'language_detected': detected}


def _translate(text, source_lang, target_lang):
    if source_lang and source_lang == target_lang:
        return text
    try:
        from deep_translator import GoogleTranslator
    except ImportError:
        return ''
    src = source_lang if source_lang in SUPPORTED_TARGETS else 'auto'
    try:
        return GoogleTranslator(source=src, target=target_lang).translate(text) or ''
    except Exception:  # noqa: BLE001 — a single bad chunk shouldn't break the stream
        return ''


def _guess_suffix(uploaded_file):
    name = (getattr(uploaded_file, 'name', '') or '').lower()
    for ext in ('.webm', '.ogg', '.wav', '.mp4', '.m4a', '.mp3'):
        if name.endswith(ext):
            return ext
    content_type = (getattr(uploaded_file, 'content_type', '') or '').lower()
    if 'webm' in content_type:
        return '.webm'
    if 'ogg' in content_type:
        return '.ogg'
    if 'mp4' in content_type or 'm4a' in content_type:
        return '.mp4'
    if 'wav' in content_type:
        return '.wav'
    return '.webm'
