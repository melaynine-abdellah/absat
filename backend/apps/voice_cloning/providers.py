"""
Pluggable voice-cloning providers.

A provider takes a reference voice sample and either:
  • synthesizes speech from text in that voice (tts), or
  • converts an existing speech recording into that voice (convert).

Three implementations ship:

  LocalXTTSProvider  — free, fully local zero-shot voice cloning via Coqui
                       XTTS-v2 (TTS mode) and FreeVC (speech-to-speech convert
                       mode). No API key. Needs `coqui-tts` + `torch` installed
                       and downloads model weights on first use. Runs on CPU or
                       Apple MPS. Supports Arabic.
  LocalRVCProvider   — runs RVC on a GPU server. Stubbed until a GPU box is
                       available; the wiring is ready (see _ensure_model).
  ElevenLabsProvider — external API. Supports Arabic. Requires ELEVENLABS_API_KEY.

Select the active provider per job (VoiceCloneJob.provider) or fall back to
VOICE_CLONE_PROVIDER env var.
"""

import os
import shutil
import subprocess
import tempfile
import threading
from pathlib import Path

import requests


class VoiceCloneError(RuntimeError):
    """Raised for any provider-level failure (surfaced onto the job record)."""


class BaseVoiceProvider:
    name = 'base'

    def clone_tts(self, reference_path: Path, text: str, language: str, out_path: Path) -> None:
        """Synthesize `text` spoken in the reference voice → write to out_path."""
        raise NotImplementedError

    def clone_convert(self, reference_path: Path, source_path: Path, out_path: Path) -> None:
        """Re-voice `source_path` with the reference timbre → write to out_path."""
        raise NotImplementedError


# --------------------------------------------------------------------------- #
# ffmpeg helper — providers need clean wav input from arbitrary uploads.
# --------------------------------------------------------------------------- #
def _to_wav(src_path: Path, dst_path: Path) -> Path:
    ffmpeg = os.environ.get('FFMPEG_BINARY') or shutil.which('ffmpeg')
    if not ffmpeg:
        raise VoiceCloneError('ffmpeg is required to prepare audio for voice cloning.')
    completed = subprocess.run(
        [ffmpeg, '-hide_banner', '-loglevel', 'error', '-y', '-i', str(src_path),
         '-ac', '1', '-ar', '22050', str(dst_path)],
        capture_output=True, text=True, timeout=600,
    )
    if completed.returncode != 0:
        raise VoiceCloneError(completed.stderr.strip() or 'ffmpeg failed to convert reference audio.')
    return dst_path


def _encode_mp3(src_wav: Path, dst_path: Path) -> None:
    """Coqui writes WAV; transcode to the job's requested container (mp3)."""
    ffmpeg = os.environ.get('FFMPEG_BINARY') or shutil.which('ffmpeg')
    if not ffmpeg:
        raise VoiceCloneError('ffmpeg is required to encode the cloned audio.')
    completed = subprocess.run(
        [ffmpeg, '-hide_banner', '-loglevel', 'error', '-y', '-i', str(src_wav),
         '-c:a', 'libmp3lame', '-b:a', '192k', str(dst_path)],
        capture_output=True, text=True, timeout=600,
    )
    if completed.returncode != 0:
        raise VoiceCloneError(completed.stderr.strip() or 'ffmpeg failed to encode cloned audio.')


# --------------------------------------------------------------------------- #
# Local Coqui XTTS-v2 / FreeVC — free, fully local, no API key.
# --------------------------------------------------------------------------- #
_xtts_lock = threading.Lock()
_xtts_model = None
_freevc_model = None


class LocalXTTSProvider(BaseVoiceProvider):
    name = 'xtts'

    # XTTS-v2 supports these language codes (ar/fr/en among them).
    SUPPORTED_LANGS = {
        'ar', 'en', 'fr', 'es', 'de', 'it', 'pt', 'pl', 'tr', 'ru',
        'nl', 'cs', 'zh-cn', 'ja', 'ko', 'hu', 'hi',
    }

    def _device(self):
        configured = os.environ.get('XTTS_DEVICE')
        if configured:
            return configured
        try:
            import torch
            if torch.cuda.is_available():
                return 'cuda'
            # MPS works but XTTS is more stable on CPU for Apple Silicon; opt in via XTTS_DEVICE=mps.
        except Exception:  # noqa: BLE001
            pass
        return 'cpu'

    def _load_tts(self):
        global _xtts_model
        try:
            from TTS.api import TTS
        except ImportError as exc:
            raise VoiceCloneError(
                'Coqui TTS is not installed. Run: pip install coqui-tts  '
                '(downloads the XTTS-v2 model on first use).'
            ) from exc
        with _xtts_lock:
            if _xtts_model is None:
                _xtts_model = TTS('tts_models/multilingual/multi-dataset/xtts_v2').to(self._device())
        return _xtts_model

    def _load_freevc(self):
        global _freevc_model
        try:
            from TTS.api import TTS
        except ImportError as exc:
            raise VoiceCloneError('Coqui TTS is not installed. Run: pip install coqui-tts') from exc
        with _xtts_lock:
            if _freevc_model is None:
                _freevc_model = TTS('voice_conversion_models/multilingual/vctk/freevc24').to(self._device())
        return _freevc_model

    def clone_tts(self, reference_path, text, language, out_path):
        if not text.strip():
            raise VoiceCloneError('Text is required for text-to-speech voice cloning.')
        lang = (language or 'ar').strip().lower()
        if lang not in self.SUPPORTED_LANGS:
            lang = 'en'
        model = self._load_tts()
        with tempfile.TemporaryDirectory(prefix='xtts_') as tmp:
            ref_wav = _to_wav(reference_path, Path(tmp) / 'ref.wav')
            raw_wav = Path(tmp) / 'out.wav'
            model.tts_to_file(
                text=text,
                speaker_wav=str(ref_wav),
                language=lang,
                file_path=str(raw_wav),
            )
            _encode_mp3(raw_wav, out_path)

    def clone_convert(self, reference_path, source_path, out_path):
        # FreeVC: re-voice `source` (content) with `reference` (target timbre).
        model = self._load_freevc()
        with tempfile.TemporaryDirectory(prefix='freevc_') as tmp:
            src_wav = _to_wav(source_path, Path(tmp) / 'src.wav')
            ref_wav = _to_wav(reference_path, Path(tmp) / 'ref.wav')
            raw_wav = Path(tmp) / 'out.wav'
            model.voice_conversion_to_file(
                source_wav=str(src_wav),
                target_wav=str(ref_wav),
                file_path=str(raw_wav),
            )
            _encode_mp3(raw_wav, out_path)


# --------------------------------------------------------------------------- #
# Local RVC (GPU server) — architecture ready, model wiring deferred.
# --------------------------------------------------------------------------- #
class LocalRVCProvider(BaseVoiceProvider):
    name = 'local'

    def _ensure_model(self):
        """
        Load the local RVC / XTTS model. Requires torch + a CUDA (or MPS) device
        and the model weights configured via RVC_MODEL_PATH. Kept lazy so the
        rest of the app runs on machines without these heavy deps installed.
        """
        try:
            import torch  # noqa: F401
        except ImportError as exc:
            raise VoiceCloneError(
                'Local voice cloning needs PyTorch + a GPU. Install torch and set '
                'RVC_MODEL_PATH, or use the ElevenLabs provider for testing.'
            ) from exc

        model_path = os.environ.get('RVC_MODEL_PATH')
        if not model_path or not Path(model_path).exists():
            raise VoiceCloneError(
                'RVC_MODEL_PATH is not configured. Point it at local RVC/XTTS '
                'weights on the GPU server, or use the ElevenLabs provider.'
            )
        # On a GPU server, load and cache the model here (e.g. XTTS / RVC pipeline).
        return model_path

    def clone_tts(self, reference_path, text, language, out_path):
        self._ensure_model()
        # GPU server implementation goes here (XTTS voice clone → out_path).
        raise VoiceCloneError('Local RVC backend is not enabled on this machine.')

    def clone_convert(self, reference_path, source_path, out_path):
        self._ensure_model()
        raise VoiceCloneError('Local RVC backend is not enabled on this machine.')


# --------------------------------------------------------------------------- #
# ElevenLabs — external API for testing (no GPU required).
# --------------------------------------------------------------------------- #
class ElevenLabsProvider(BaseVoiceProvider):
    name = 'elevenlabs'
    BASE = 'https://api.elevenlabs.io/v1'

    def __init__(self):
        self.api_key = os.environ.get('ELEVENLABS_API_KEY', '').strip()
        if not self.api_key:
            raise VoiceCloneError(
                'ELEVENLABS_API_KEY is not set. Add it to backend/.env to test '
                'voice cloning, or switch the provider to "local" on a GPU server.'
            )
        # eleven_multilingual_v2 covers Arabic, French and English.
        self.model_id = os.environ.get('ELEVENLABS_MODEL', 'eleven_multilingual_v2')

    def _headers(self, extra=None):
        h = {'xi-api-key': self.api_key}
        if extra:
            h.update(extra)
        return h

    def _create_voice(self, reference_path: Path, label: str) -> str:
        """Instant Voice Cloning — upload a sample, return a voice_id."""
        with reference_path.open('rb') as fh:
            files = {'files': (reference_path.name, fh, 'audio/mpeg')}
            data = {'name': label[:40] or 'cloned-voice'}
            resp = requests.post(
                f'{self.BASE}/voices/add',
                headers=self._headers(),
                data=data,
                files=files,
                timeout=120,
            )
        if resp.status_code >= 400:
            raise VoiceCloneError(f'ElevenLabs voice clone failed ({resp.status_code}): {resp.text[:300]}')
        voice_id = resp.json().get('voice_id')
        if not voice_id:
            raise VoiceCloneError('ElevenLabs did not return a voice_id.')
        return voice_id

    def _delete_voice(self, voice_id: str) -> None:
        try:
            requests.delete(f'{self.BASE}/voices/{voice_id}', headers=self._headers(), timeout=30)
        except Exception:  # noqa: BLE001 — cleanup is best-effort
            pass

    def _tts(self, voice_id: str, text: str, out_path: Path) -> None:
        resp = requests.post(
            f'{self.BASE}/text-to-speech/{voice_id}',
            headers=self._headers({'Content-Type': 'application/json', 'Accept': 'audio/mpeg'}),
            json={'text': text, 'model_id': self.model_id,
                  'voice_settings': {'stability': 0.5, 'similarity_boost': 0.85}},
            timeout=180,
        )
        if resp.status_code >= 400:
            raise VoiceCloneError(f'ElevenLabs TTS failed ({resp.status_code}): {resp.text[:300]}')
        out_path.write_bytes(resp.content)

    def clone_tts(self, reference_path, text, language, out_path):
        if not text.strip():
            raise VoiceCloneError('Text is required for text-to-speech voice cloning.')
        voice_id = self._create_voice(reference_path, f'clone-{reference_path.stem}')
        try:
            self._tts(voice_id, text, out_path)
        finally:
            self._delete_voice(voice_id)

    def clone_convert(self, reference_path, source_path, out_path):
        """Speech-to-speech: re-voice source audio with the cloned timbre."""
        voice_id = self._create_voice(reference_path, f'clone-{reference_path.stem}')
        try:
            with source_path.open('rb') as fh:
                files = {'audio': (source_path.name, fh, 'audio/mpeg')}
                data = {'model_id': os.environ.get('ELEVENLABS_STS_MODEL', 'eleven_english_sts_v2')}
                resp = requests.post(
                    f'{self.BASE}/speech-to-speech/{voice_id}',
                    headers=self._headers({'Accept': 'audio/mpeg'}),
                    data=data,
                    files=files,
                    timeout=300,
                )
            if resp.status_code >= 400:
                raise VoiceCloneError(f'ElevenLabs speech-to-speech failed ({resp.status_code}): {resp.text[:300]}')
            out_path.write_bytes(resp.content)
        finally:
            self._delete_voice(voice_id)


# --------------------------------------------------------------------------- #
# Factory
# --------------------------------------------------------------------------- #
_PROVIDERS = {
    'xtts': LocalXTTSProvider,
    'local': LocalRVCProvider,
    'elevenlabs': ElevenLabsProvider,
}


def _coqui_installed():
    try:
        import importlib.util
        return importlib.util.find_spec('TTS') is not None
    except Exception:  # noqa: BLE001
        return False


def get_provider(name: str = None) -> BaseVoiceProvider:
    name = (name or os.environ.get('VOICE_CLONE_PROVIDER', 'xtts')).strip().lower()
    provider_cls = _PROVIDERS.get(name)
    if not provider_cls:
        raise VoiceCloneError(f'Unknown voice-clone provider "{name}".')
    return provider_cls()


def available_providers():
    """Lightweight capability report for the UI (which providers are configured)."""
    return {
        'xtts': _coqui_installed(),
        'local': bool(os.environ.get('RVC_MODEL_PATH')),
        'elevenlabs': bool(os.environ.get('ELEVENLABS_API_KEY')),
    }
