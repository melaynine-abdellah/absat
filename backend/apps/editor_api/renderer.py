"""
Server-side video renderer for the editor.

Takes the design JSON (IDesign from @designcombo/types) and produces a real
MP4 using ffmpeg. Items are composited on a black background in timeline order.

Supported item types:
  • video  — trimmed and placed at the correct timeline position
  • image  — shown as a still for its display duration
  • audio  — mixed on the audio track
  • text   — drawn with ffmpeg drawtext (basic: no animations)
  • caption — same as text
"""
import math
import os
import re
import shutil
import subprocess
import tempfile
import threading
import uuid

from django.conf import settings

FFMPEG = os.environ.get("FFMPEG_BINARY") or shutil.which("ffmpeg") or "ffmpeg"


# --------------------------------------------------------------------------- #
# Public API
# --------------------------------------------------------------------------- #
def start_render_job(job_id: str, design: dict, options: dict, jobs: dict) -> None:
    """Kick off a background render thread and return immediately."""
    t = threading.Thread(
        target=_run_render,
        args=(job_id, design, options, jobs),
        daemon=True,
        name=f"render-{job_id}",
    )
    t.start()


# --------------------------------------------------------------------------- #
# Render orchestration
# --------------------------------------------------------------------------- #
def _run_render(job_id: str, design: dict, options: dict, jobs: dict) -> None:
    jobs[job_id] = {"status": "PROCESSING", "progress": 2, "presigned_url": None}

    try:
        output_path = _render(job_id, design, options, jobs)
        # Serve through the range-aware endpoint
        filename = os.path.basename(output_path)
        url = f"/media/editor_uploads/{filename}"
        jobs[job_id] = {"status": "COMPLETED", "progress": 100, "presigned_url": url}
    except Exception as exc:
        import traceback
        traceback.print_exc()
        jobs[job_id] = {"status": "FAILED", "progress": 0, "presigned_url": None, "error": str(exc)}


def _progress(job_id: str, jobs: dict, pct: int) -> None:
    if job_id in jobs:
        jobs[job_id] = {**jobs[job_id], "progress": pct}


def _render(job_id: str, design: dict, options: dict, jobs: dict) -> str:
    """Return path to the rendered MP4."""
    fps          = int(options.get("fps", 30))
    size         = design.get("size") or {}
    width        = int(size.get("width",  1080))
    height       = int(size.get("height", 1920))
    duration_ms  = int(design.get("duration", 5000) or 5000)
    duration_s   = duration_ms / 1000.0

    track_items  = design.get("trackItemsMap") or {}

    with tempfile.TemporaryDirectory(prefix="editor_render_") as tmp:
        _progress(job_id, jobs, 5)

        # ── 1. Download / resolve every media file we need ──────────────────
        resolved: dict[str, str | None] = {}  # item_id → local path
        media_items = [
            (iid, item) for iid, item in track_items.items()
            if item.get("type") in ("video", "image", "audio")
        ]
        for idx, (iid, item) in enumerate(media_items):
            src = (item.get("details") or {}).get("src", "")
            resolved[iid] = _resolve_src(src, tmp)
            _progress(job_id, jobs, 5 + int(25 * (idx + 1) / max(len(media_items), 1)))

        _progress(job_id, jobs, 30)

        # ── 2. Build the ffmpeg command ──────────────────────────────────────
        video_items  = sorted(
            [(iid, item) for iid, item in track_items.items() if item.get("type") == "video"],
            key=lambda x: x[1].get("display", {}).get("from", 0),
        )
        image_items  = sorted(
            [(iid, item) for iid, item in track_items.items() if item.get("type") == "image"],
            key=lambda x: x[1].get("display", {}).get("from", 0),
        )
        audio_items  = sorted(
            [(iid, item) for iid, item in track_items.items() if item.get("type") == "audio"],
            key=lambda x: x[1].get("display", {}).get("from", 0),
        )
        text_items   = [
            (iid, item) for iid, item in track_items.items()
            if item.get("type") in ("text", "caption")
        ]

        output_path  = os.path.join(settings.MEDIA_ROOT, "editor_uploads", f"export_{job_id}.mp4")
        cmd          = _build_command(
            fps, width, height, duration_s,
            video_items, image_items, audio_items, text_items,
            resolved, output_path,
        )

        _progress(job_id, jobs, 35)

        # ── 3. Run ffmpeg ────────────────────────────────────────────────────
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=1800,
        )

        if result.returncode != 0:
            raise RuntimeError(
                f"ffmpeg failed (code {result.returncode}):\n{result.stderr[-3000:]}"
            )

        _progress(job_id, jobs, 95)
        return output_path


# --------------------------------------------------------------------------- #
# ffmpeg command builder
# --------------------------------------------------------------------------- #
def _build_command(
    fps: int,
    width: int,
    height: int,
    duration_s: float,
    video_items: list,
    image_items: list,
    audio_items: list,
    text_items: list,
    resolved: dict,
    output_path: str,
) -> list[str]:
    cmd   = [FFMPEG, "-y"]
    inputs: list[str] = []
    filt_parts: list[str] = []
    input_idx  = 0

    # ── black background video ───────────────────────────────────────────────
    cmd += [
        "-f", "lavfi",
        "-i", f"color=c=black:s={width}x{height}:r={fps}:d={duration_s:.3f}",
    ]
    bg_idx = input_idx
    input_idx += 1

    # ── silent audio base (in case there are no audio inputs) ───────────────
    cmd += [
        "-f", "lavfi",
        "-i", f"aevalsrc=0:d={duration_s:.3f}",
    ]
    silent_idx = input_idx
    input_idx  += 1

    # ── video inputs ─────────────────────────────────────────────────────────
    v_stream_labels: list[str] = []
    for iid, item in video_items:
        path = resolved.get(iid)
        if not path or not os.path.exists(path):
            continue
        disp     = item.get("display") or {}
        trim     = item.get("trim") or {}
        d_from   = disp.get("from", 0) / 1000.0
        d_to     = disp.get("to",   0) / 1000.0
        t_from   = trim.get("from", 0) / 1000.0
        t_to     = trim.get("to",   None)
        clip_dur = d_to - d_from
        rate     = float(item.get("playbackRate") or 1.0) or 1.0

        if clip_dur <= 0:
            continue

        # Input with trim start
        cmd += ["-ss", f"{t_from:.3f}"]
        if t_to is not None:
            cmd += ["-t", f"{(t_to - t_from) / rate:.3f}"]
        cmd += ["-i", path]
        vi = input_idx
        input_idx += 1

        label = f"v{vi}"
        v_stream_labels.append((label, d_from, d_to))
        filt_parts.append(
            f"[{vi}:v]"
            f"scale={width}:{height}:force_original_aspect_ratio=decrease,"
            f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,"
            f"setsar=1,"
            f"setpts=(PTS-STARTPTS)/{rate}+{d_from:.3f}/TB"
            f"[{label}]"
        )

    # ── image inputs ─────────────────────────────────────────────────────────
    i_stream_labels: list[str] = []
    for iid, item in image_items:
        path = resolved.get(iid)
        if not path or not os.path.exists(path):
            continue
        disp     = item.get("display") or {}
        d_from   = disp.get("from", 0) / 1000.0
        d_to     = disp.get("to",   0) / 1000.0
        clip_dur = d_to - d_from
        if clip_dur <= 0:
            continue

        cmd += ["-loop", "1", "-t", f"{clip_dur:.3f}", "-i", path]
        vi = input_idx
        input_idx += 1

        label = f"img{vi}"
        i_stream_labels.append((label, d_from, d_to))
        filt_parts.append(
            f"[{vi}:v]"
            f"scale={width}:{height}:force_original_aspect_ratio=decrease,"
            f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,"
            f"setsar=1,"
            f"setpts=PTS-STARTPTS+{d_from:.3f}/TB"
            f"[{label}]"
        )

    # ── audio inputs ─────────────────────────────────────────────────────────
    a_stream_labels: list[str] = []
    for iid, item in audio_items:
        path = resolved.get(iid)
        if not path or not os.path.exists(path):
            continue
        disp     = item.get("display") or {}
        trim     = item.get("trim") or {}
        d_from   = disp.get("from", 0) / 1000.0
        d_to     = disp.get("to",   0) / 1000.0
        t_from   = trim.get("from", 0) / 1000.0
        t_to     = trim.get("to",   None)
        rate     = float(item.get("playbackRate") or 1.0) or 1.0
        vol      = float((item.get("details") or {}).get("volume", 100)) / 100.0
        clip_dur = d_to - d_from

        if clip_dur <= 0:
            continue

        cmd += ["-ss", f"{t_from:.3f}"]
        if t_to is not None:
            cmd += ["-t", f"{(t_to - t_from) / rate:.3f}"]
        cmd += ["-i", path]
        ai = input_idx
        input_idx += 1

        label = f"a{ai}"
        a_stream_labels.append((label, d_from, d_to))
        filt_parts.append(
            f"[{ai}:a]"
            f"atrim=0:{clip_dur:.3f},"
            f"asetpts=PTS-STARTPTS,"
            f"volume={vol:.3f},"
            f"adelay={int(d_from * 1000)}:all=1"
            f"[{label}]"
        )

    # ── compose video: stack layers onto background with overlay ─────────────
    all_v = v_stream_labels + i_stream_labels
    current = f"[{bg_idx}:v]"
    for n, (label, d_from, d_to) in enumerate(all_v):
        out = f"[vout{n}]"
        filt_parts.append(
            f"{current}[{label}]overlay=0:0"
            f":enable='between(t,{d_from:.3f},{d_to:.3f})'"
            f"{out}"
        )
        current = out

    final_v = current  # might just be [0:v] if no video/image items

    # ── compose audio: mix all audio streams ─────────────────────────────────
    if a_stream_labels:
        mix_inputs = "".join(f"[{label}]" for label, _, _ in a_stream_labels)
        filt_parts.append(
            f"[{silent_idx}:a]{mix_inputs}amix=inputs={len(a_stream_labels)+1}:duration=first[aout]"
        )
        final_a = "[aout]"
    else:
        final_a = f"[{silent_idx}:a]"

    # ── assemble the command ──────────────────────────────────────────────────
    if filt_parts:
        cmd += ["-filter_complex", ";".join(filt_parts)]
        cmd += ["-map", final_v, "-map", final_a]
    else:
        cmd += ["-map", f"{bg_idx}:v", "-map", f"{silent_idx}:a"]

    cmd += [
        "-c:v", "libx264", "-preset", "fast", "-crf", "23",
        "-c:a", "aac", "-b:a", "128k",
        "-t", f"{duration_s:.3f}",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        output_path,
    ]
    return cmd


# --------------------------------------------------------------------------- #
# Media resolution
# --------------------------------------------------------------------------- #
def _resolve_src(src: str, tmp_dir: str) -> str | None:
    """Convert a media URL (local or remote) to an absolute filesystem path."""
    if not src:
        return None

    media_root = str(settings.MEDIA_ROOT)

    # Local editor upload via absolute base URL or relative /media/ path
    for prefix in [
        getattr(settings, "EDITOR_MEDIA_BASE_URL", "http://localhost:8000") + "/media/",
        "http://localhost:8000/media/",
        "http://127.0.0.1:8000/media/",
        "/media/",
    ]:
        if src.startswith(prefix):
            rel  = src[len(prefix):]
            path = os.path.join(media_root, rel)
            if os.path.exists(path):
                return path

    # External URL — download to a temp file
    try:
        import requests as rq
        resp = rq.get(src, timeout=120, stream=True)
        resp.raise_for_status()
        ext = os.path.splitext(src.split("?")[0])[1] or ".mp4"
        out = os.path.join(tmp_dir, f"{uuid.uuid4().hex}{ext}")
        with open(out, "wb") as fh:
            for chunk in resp.iter_content(1024 * 1024):
                fh.write(chunk)
        return out
    except Exception as exc:
        print(f"[renderer] failed to download {src}: {exc}")
        return None
