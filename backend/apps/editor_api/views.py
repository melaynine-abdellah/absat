"""
Internal backend for the ported video editor (designcombo).

Everything the editor needs is served from the platform itself — no external
services (no cloud presign, no Pexels, no third-party AI). This first slice
implements file uploads against the platform's own MEDIA storage and returns
valid (empty) responses for the stock/AI panels so they degrade gracefully
instead of 404-ing. The stock panels will later be wired to the platform's
media library and TTS.
"""
import asyncio
import json
import mimetypes
import os
import re
import shutil
import subprocess
import tempfile
import uuid

from django.conf import settings
from django.http import HttpResponse, JsonResponse
from django.views.decorators.csrf import csrf_exempt

UPLOAD_SUBDIR = "editor_uploads"

# Simple in-memory render job store (resets on server restart).
_render_jobs: dict = {}

# edge-tts voice list cache (fetched once per process lifetime).
_edge_tts_voices_cache: list | None = None


def _media_dir():
    path = os.path.join(settings.MEDIA_ROOT, UPLOAD_SUBDIR)
    os.makedirs(path, exist_ok=True)
    return path


def _media_url(filename: str) -> str:
    """Return an absolute URL to the editor upload.

    We use an absolute http://localhost:8000 URL instead of a relative /media/
    path so the browser hits Django directly for Range requests (seeking).
    The Next.js dev proxy buffers responses and doesn't forward Range headers,
    which breaks Remotion's audio/video seek. CORS is allow-all on this server.
    """
    base = getattr(settings, "EDITOR_MEDIA_BASE_URL",
                   "http://localhost:8000")
    return f"{base}/media/{UPLOAD_SUBDIR}/{filename}"


def _run_async(coro):
    """Run an async coroutine from a synchronous Django view."""
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        loop = None
    if loop and loop.is_running():
        import concurrent.futures
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            fut = pool.submit(asyncio.run, coro)
            return fut.result()
    return asyncio.run(coro)


# --------------------------------------------------------------------------- #
# Uploads — local "presigned" flow backed by MEDIA_ROOT
# --------------------------------------------------------------------------- #
@csrf_exempt
def presign(request):
    """POST {userId, fileNames[]} -> {uploads:[{presignedUrl, url, ...}]}.

    Mirrors the editor's cloud presign contract, but the presignedUrl points
    back at this server's PUT receiver and the final url is a local MEDIA url.
    """
    if request.method != "POST":
        return HttpResponse(status=405)
    try:
        body = json.loads(request.body or b"{}")
    except ValueError:
        return JsonResponse({"error": "invalid json"}, status=400)

    file_names = body.get("fileNames") or []
    if not isinstance(file_names, list) or not file_names:
        return JsonResponse({"error": "fileNames is required"}, status=400)

    # Uploads are retained for MEDIA_RETENTION_DAYS days — sweep expired ones.
    from apps.media_assets.retention import maybe_purge
    maybe_purge()

    # The PUT presigned URL goes directly to Django (not through the Next.js
    # proxy) so that large files (100MB+ MOV/MP4) are not limited by Next.js's
    # 10MB rewrite body cap. CORS is allow-all on this server.
    direct_base = getattr(settings, "EDITOR_MEDIA_BASE_URL", "http://localhost:8000")

    uploads = []
    for name in file_names:
        ext = os.path.splitext(str(name))[1]
        unique = f"{uuid.uuid4().hex}{ext}"
        rel = f"{UPLOAD_SUBDIR}/{unique}"
        content_type = mimetypes.guess_type(str(name))[0] or "application/octet-stream"
        uploads.append({
            "fileName": name,
            "filePath": rel,
            "contentType": content_type,
            # Direct to Django — bypasses Next.js 10 MB proxy body limit.
            "presignedUrl": f"{direct_base}/api/uploads/put/{unique}",
            "url": _media_url(unique),
            "folder": None,
        })
    return JsonResponse({"uploads": uploads})


@csrf_exempt
def put_file(request, name):
    """PUT raw file body -> store under MEDIA_ROOT/editor_uploads/<name>.

    Handles OPTIONS preflight for cross-origin PUT requests (browser → Django
    directly, bypassing the Next.js 10 MB proxy limit).
    Streams the body in 1 MB chunks so large videos don't blow memory.
    """
    # CORS preflight for direct cross-origin PUT from the browser.
    if request.method == "OPTIONS":
        resp = HttpResponse(status=204)
        resp["Access-Control-Allow-Origin"]  = "*"
        resp["Access-Control-Allow-Methods"] = "PUT, OPTIONS"
        resp["Access-Control-Allow-Headers"] = "Content-Type"
        resp["Access-Control-Max-Age"]       = "86400"
        return resp

    if request.method != "PUT":
        return HttpResponse(status=405)

    safe = os.path.basename(name)
    if not safe:
        return HttpResponse(status=400)
    dest = os.path.join(_media_dir(), safe)
    with open(dest, "wb") as fh:
        for chunk in iter(lambda: request.read(1024 * 1024), b""):
            fh.write(chunk)
    resp = HttpResponse(status=200)
    resp["Access-Control-Allow-Origin"] = "*"
    return resp


@csrf_exempt
def url_import(request):
    """POST {userId, urls[]} -> download each URL into MEDIA and return uploads."""
    if request.method != "POST":
        return HttpResponse(status=405)
    try:
        body = json.loads(request.body or b"{}")
    except ValueError:
        return JsonResponse({"error": "invalid json"}, status=400)

    urls = body.get("urls") or []
    uploads = []
    try:
        import requests as rq
    except ImportError:
        return JsonResponse({"uploads": []})

    from apps.media_assets.retention import maybe_purge
    maybe_purge()

    for u in urls:
        try:
            resp = rq.get(u, timeout=30)
            resp.raise_for_status()
            ext = os.path.splitext(str(u).split("?")[0])[1] or ""
            unique = f"{uuid.uuid4().hex}{ext}"
            with open(os.path.join(_media_dir(), unique), "wb") as fh:
                fh.write(resp.content)
            rel = f"{UPLOAD_SUBDIR}/{unique}"
            content_type = (
                resp.headers.get("Content-Type")
                or mimetypes.guess_type(str(u))[0]
                or "application/octet-stream"
            )
            uploads.append({
                "fileName": os.path.basename(str(u).split("?")[0]) or unique,
                "filePath": rel,
                "contentType": content_type,
                "originalUrl": u,
                "url": _media_url(unique),
                "folder": None,
            })
        except Exception:  # noqa: BLE001 — skip a bad URL, keep the rest
            continue
    return JsonResponse({"uploads": uploads})


# --------------------------------------------------------------------------- #
# Stock / AI panels
# --------------------------------------------------------------------------- #
def _pexels_key():
    return getattr(settings, "PEXELS_API_KEY", "") or ""


@csrf_exempt
def pexels_photos(request):
    """GET ?query&page&per_page -> Pexels images transformed to the editor shape."""
    key = _pexels_key()
    query = request.GET.get("query")
    page = request.GET.get("page", "1")
    per_page = request.GET.get("per_page", "20")
    if not key:
        return JsonResponse({"photos": [], "total_results": 0, "page": int(page), "per_page": 0})

    import requests as rq
    base = "https://api.pexels.com/v1"
    url = (
        f"{base}/search?query={rq.utils.quote(query)}&page={page}&per_page={per_page}"
        if query else f"{base}/curated?page={page}&per_page={per_page}"
    )
    try:
        data = rq.get(url, headers={"Authorization": key}, timeout=20).json()
    except Exception:  # noqa: BLE001
        return JsonResponse({"photos": [], "total_results": 0, "page": int(page), "per_page": 0})

    photos = [{
        "id": f"pexels_{p['id']}",
        "details": {
            "src": p["src"]["large2x"],
            "width": p["width"],
            "height": p["height"],
            "photographer": p.get("photographer"),
            "photographer_url": p.get("photographer_url"),
            "alt": p.get("alt"),
        },
        "preview": p["src"]["medium"],
        "type": "image",
        "metadata": {
            "pexels_id": p["id"],
            "avg_color": p.get("avg_color"),
            "original_url": p["src"]["original"],
        },
    } for p in data.get("photos", [])]

    return JsonResponse({
        "photos": photos,
        "total_results": data.get("total_results", 0),
        "page": data.get("page", int(page)),
        "per_page": data.get("per_page", int(per_page)),
        "next_page": data.get("next_page"),
        "prev_page": data.get("prev_page"),
    })


@csrf_exempt
def pexels_videos(request):
    """GET ?query&page&per_page -> Pexels videos transformed to the editor shape."""
    key = _pexels_key()
    query = request.GET.get("query")
    page = request.GET.get("page", "1")
    per_page = request.GET.get("per_page", "15")
    if not key:
        return JsonResponse({"videos": [], "total_results": 0, "page": int(page), "per_page": 0})

    import requests as rq
    base = "https://api.pexels.com/videos"
    url = (
        f"{base}/search?query={rq.utils.quote(query)}&page={page}&per_page={per_page}"
        if query else f"{base}/popular?page={page}&per_page={per_page}"
    )
    try:
        data = rq.get(url, headers={"Authorization": key}, timeout=20).json()
    except Exception:  # noqa: BLE001
        return JsonResponse({"videos": [], "total_results": 0, "page": int(page), "per_page": 0})

    videos = []
    for v in data.get("videos", []):
        files = v.get("video_files", [])
        video_file = next((f for f in files if f.get("quality") in ("hd", "sd")), files[0] if files else {})
        pics = v.get("video_pictures", [])
        preview = pics[0]["picture"] if pics else v.get("image", "")
        videos.append({
            "id": f"pexels_video_{v['id']}",
            "details": {
                "src": video_file.get("link", ""),
                "width": v.get("width"),
                "height": v.get("height"),
                "duration": v.get("duration"),
                "fps": video_file.get("fps", 30),
            },
            "preview": preview,
            "type": "video",
            "metadata": {
                "pexels_id": v["id"],
                "user": v.get("user"),
                "video_files": files,
                "video_pictures": pics,
            },
        })

    return JsonResponse({
        "videos": videos,
        "total_results": data.get("total_results", 0),
        "page": data.get("page", int(page)),
        "per_page": data.get("per_page", int(per_page)),
        "next_page": data.get("next_page"),
        "prev_page": data.get("prev_page"),
    })


@csrf_exempt
def audio_music(request):
    return JsonResponse({"musics": [], "pagination": {"hasMore": False}})


@csrf_exempt
def audio_sfx(request):
    return JsonResponse({"soundEffects": [], "pagination": {"hasMore": False}})


# --------------------------------------------------------------------------- #
# Voices — edge-tts voice catalogue
# --------------------------------------------------------------------------- #
@csrf_exempt
def voices(request):
    """GET/POST {limit, page, query: {languages, genders}} -> edge-tts voice list."""
    global _edge_tts_voices_cache

    try:
        import edge_tts
    except ImportError:
        return JsonResponse({"voices": []})

    # Parse filters from POST body
    languages: list = []
    genders: list = []
    if request.method == "POST":
        try:
            body = json.loads(request.body or b"{}")
            q = body.get("query") or {}
            languages = [str(l).lower() for l in (q.get("languages") or [])]
            genders = [str(g).lower() for g in (q.get("genders") or [])]
        except (ValueError, AttributeError):
            pass

    # Fetch and cache the voice list (one network call per process lifetime).
    if _edge_tts_voices_cache is None:
        try:
            _edge_tts_voices_cache = _run_async(edge_tts.list_voices())
        except Exception:
            _edge_tts_voices_cache = []

    def _gender(v: dict) -> str:
        return v.get("Gender", "").lower()

    def _lang_code(v: dict) -> str:
        locale = v.get("Locale", "")
        return locale.split("-")[0].lower() if locale else ""

    result = []
    for v in _edge_tts_voices_cache:
        lang = _lang_code(v)
        gender = _gender(v)
        if languages and lang not in languages:
            continue
        if genders and gender not in genders:
            continue
        short_name = v.get("ShortName", "")
        friendly = v.get("FriendlyName", "") or short_name
        result.append({
            "id": short_name,
            "name": friendly,
            "language": lang,
            "locale": v.get("Locale", ""),
            "gender": gender,
            "preview_url": None,
        })

    return JsonResponse({"voices": result})


# --------------------------------------------------------------------------- #
# Generate voice — edge-tts TTS synthesis
# --------------------------------------------------------------------------- #
@csrf_exempt
def generate_voice(request):
    """POST {text, voiceId, folder?} -> {agent: {url, duration, contentType}}."""
    if request.method != "POST":
        return HttpResponse(status=405)
    try:
        body = json.loads(request.body or b"{}")
    except ValueError:
        return JsonResponse({"error": "invalid json"}, status=400)

    text = (body.get("text") or "").strip()
    voice_id = body.get("voiceId") or "en-US-AriaNeural"
    if not text:
        return JsonResponse({"error": "text is required"}, status=400)

    try:
        import edge_tts
    except ImportError:
        return JsonResponse({"error": "edge-tts is not installed"}, status=503)

    filename = f"voice_{uuid.uuid4().hex}.mp3"
    dest = os.path.join(_media_dir(), filename)

    async def _generate():
        communicate = edge_tts.Communicate(text, voice_id)
        await communicate.save(dest)

    try:
        _run_async(_generate())
    except Exception as exc:
        return JsonResponse({"error": str(exc)}, status=500)

    # Attempt to read duration via ffprobe (best-effort).
    duration = _probe_duration(dest)

    return JsonResponse({
        "agent": {
            "url": _media_url(filename),
            "duration": duration,
            "contentType": "audio/mpeg",
        }
    })


# --------------------------------------------------------------------------- #
# Transcribe — faster-whisper word-level captions
# --------------------------------------------------------------------------- #
@csrf_exempt
def transcribe(request):
    """POST {url, targetLanguage} -> {transcribe: {url}} (JSON captions file)."""
    if request.method != "POST":
        return HttpResponse(status=405)
    try:
        body = json.loads(request.body or b"{}")
    except ValueError:
        return JsonResponse({"error": "invalid json"}, status=400)

    media_url = (body.get("url") or "").strip()
    language = body.get("targetLanguage") or None

    if not media_url:
        return JsonResponse({"error": "url is required"}, status=400)

    # Resolve the URL to a local filesystem path.
    media_root = str(settings.MEDIA_ROOT)
    media_url_prefix = settings.MEDIA_URL  # "/media/"
    local_path: str | None = None
    _tmp_file: str | None = None

    if media_url.startswith(media_url_prefix):
        rel = media_url[len(media_url_prefix):]
        local_path = os.path.join(media_root, rel)
    else:
        # External / absolute URL — download it.
        try:
            import requests as rq
            resp = rq.get(media_url, timeout=120, stream=True)
            resp.raise_for_status()
            ext = os.path.splitext(media_url.split("?")[0])[1] or ".mp4"
            tmp = tempfile.NamedTemporaryFile(suffix=ext, delete=False)
            for chunk in resp.iter_content(1024 * 1024):
                tmp.write(chunk)
            tmp.close()
            local_path = _tmp_file = tmp.name
        except Exception as exc:
            return JsonResponse({"error": f"failed to download media: {exc}"}, status=400)

    if not local_path or not os.path.exists(local_path):
        return JsonResponse({"error": f"media file not found: {media_url}"}, status=404)

    try:
        words = _whisper_transcribe(local_path, language)
    except Exception as exc:
        return JsonResponse({"error": str(exc)}, status=500)
    finally:
        if _tmp_file and os.path.exists(_tmp_file):
            os.unlink(_tmp_file)

    caption_data = {"results": {"main": {"words": words}}}
    json_filename = f"captions_{uuid.uuid4().hex}.json"
    json_dest = os.path.join(_media_dir(), json_filename)
    with open(json_dest, "w", encoding="utf-8") as fh:
        json.dump(caption_data, fh, ensure_ascii=False)

    return JsonResponse({"transcribe": {"url": _media_url(json_filename)}})


def _whisper_transcribe(media_path: str, language: str | None = None) -> list:
    """Extract audio and run faster-whisper with word-level timestamps."""
    ffmpeg_bin = os.environ.get("FFMPEG_BINARY") or shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("ffmpeg is required for transcription but was not found.")

    from faster_whisper import WhisperModel

    with tempfile.TemporaryDirectory(prefix="editor_tr_") as tmpdir:
        wav_path = os.path.join(tmpdir, "audio.wav")
        subprocess.run(
            [
                ffmpeg_bin, "-hide_banner", "-loglevel", "error", "-y",
                "-i", media_path,
                "-vn", "-ac", "1", "-ar", "16000", "-f", "wav", wav_path,
            ],
            check=True,
            timeout=1800,
        )

        model_name = os.environ.get("WHISPER_MODEL", "base")
        model = WhisperModel(model_name, compute_type="int8")
        segments_iter, _info = model.transcribe(
            wav_path,
            language=language,
            word_timestamps=True,
            vad_filter=True,
        )

        words = []
        for seg in segments_iter:
            if seg.words:
                for w in seg.words:
                    words.append({
                        "word": w.word.strip(),
                        "start": round(w.start, 3),
                        "end": round(w.end, 3),
                        "confidence": round(w.probability, 3),
                    })
            else:
                words.append({
                    "word": seg.text.strip(),
                    "start": round(seg.start, 3),
                    "end": round(seg.end, 3),
                    "confidence": 0.9,
                })
        return words


# --------------------------------------------------------------------------- #
# Render — export pipeline (real ffmpeg-based MP4 rendering)
# --------------------------------------------------------------------------- #
@csrf_exempt
def render(request, job_id: str | None = None):
    """POST {design, options} -> {render: {id}}; GET render/<id> -> status."""
    if request.method == "POST" and job_id is None:
        try:
            body = json.loads(request.body or b"{}")
        except ValueError:
            return JsonResponse({"error": "invalid json"}, status=400)

        design = body.get("design")
        options = body.get("options", {})
        fmt = (options.get("format") or "mp4").lower()
        rid = uuid.uuid4().hex

        if fmt == "json":
            # Instant JSON export — save the design file and mark complete.
            filename = f"export_{rid}.json"
            dest = os.path.join(_media_dir(), filename)
            with open(dest, "w", encoding="utf-8") as fh:
                json.dump(design, fh, ensure_ascii=False, indent=2)
            _render_jobs[rid] = {
                "status": "COMPLETED",
                "progress": 100,
                "presigned_url": _media_url(filename),
            }
        else:
            # Real MP4 render via ffmpeg — starts a background thread.
            from .renderer import start_render_job
            _render_jobs[rid] = {"status": "PENDING", "progress": 0, "presigned_url": None}
            start_render_job(rid, design or {}, options, _render_jobs)

        return JsonResponse({"render": {"id": rid}})

    if request.method == "GET" and job_id:
        job = _render_jobs.get(job_id)
        if not job:
            return JsonResponse({"error": "render job not found"}, status=404)
        return JsonResponse({
            "render": {
                "id": job_id,
                "status": job["status"],
                "progress": job["progress"],
                "presigned_url": job.get("presigned_url"),
            }
        })

    return HttpResponse(status=405)


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #
def _probe_duration(path: str) -> float:
    """Return media duration in seconds via ffprobe, or 0 on failure."""
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        return 0.0
    try:
        result = subprocess.run(
            [
                ffprobe, "-v", "error",
                "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1",
                path,
            ],
            capture_output=True, text=True, timeout=10,
        )
        return float(result.stdout.strip())
    except Exception:
        return 0.0


# --------------------------------------------------------------------------- #
# Range-aware media serving — required so Remotion can seek audio/video
# --------------------------------------------------------------------------- #
def serve_editor_media(request, name: str):
    """Serve editor_uploads files with HTTP Range request support.

    Django's dev static server does not support Range requests, which breaks
    Remotion's audio/video seeking. This view handles the Range header so the
    Remotion player can seek to arbitrary positions.
    """
    from django.http import HttpResponse, Http404

    safe = os.path.basename(name)
    if not safe:
        raise Http404

    file_path = os.path.join(_media_dir(), safe)
    if not os.path.exists(file_path):
        raise Http404

    file_size = os.path.getsize(file_path)
    content_type = mimetypes.guess_type(file_path)[0] or "application/octet-stream"

    range_header = request.META.get("HTTP_RANGE", "")
    range_match = re.match(r"bytes=(\d+)-(\d*)", range_header) if range_header else None

    if range_match:
        start = int(range_match.group(1))
        end = int(range_match.group(2)) if range_match.group(2) else file_size - 1
        end = min(end, file_size - 1)
        length = end - start + 1

        with open(file_path, "rb") as fh:
            fh.seek(start)
            data = fh.read(length)

        response = HttpResponse(data, status=206, content_type=content_type)
        response["Content-Range"] = f"bytes {start}-{end}/{file_size}"
        response["Content-Length"] = str(length)
        response["Accept-Ranges"] = "bytes"
    else:
        with open(file_path, "rb") as fh:
            data = fh.read()
        response = HttpResponse(data, content_type=content_type)
        response["Content-Length"] = str(file_size)
        response["Accept-Ranges"] = "bytes"

    response["Access-Control-Allow-Origin"] = "*"
    return response
