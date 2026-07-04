"""Cut + reframe a highlight into a vertical short — fast, single-encode.

Pipeline per clip:
  1. An isolated cv2 worker samples the largest face's centre across the clip
     (sparse, no video encode) and returns a trajectory as JSON.
  2. We turn that trajectory into a smoothed, time-interpolated ffmpeg `crop`
     expression and do cut + reframe + H.264 encode in ONE ffmpeg pass.

This module must NOT import cv2 (the main pipeline process imports faster-whisper
/ PyAV, and the two crash if loaded in the same process — see _reframe_worker).
"""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

_WORKER = str(Path(__file__).with_name('_reframe_worker.py'))


def _ffmpeg():
    return os.environ.get('FFMPEG_BINARY') or shutil.which('ffmpeg') or 'ffmpeg'


# --------------------------------------------------------------------------- #
# Crop-expression builder
# --------------------------------------------------------------------------- #
def _reduce(points, thr):
    """Keep first/last and any point that moved more than `thr` px from the last kept."""
    if len(points) <= 2:
        return points
    kept = [points[0]]
    for p in points[1:-1]:
        if abs(p[1] - kept[-1][1]) >= thr:
            kept.append(p)
    kept.append(points[-1])
    return kept


def _piecewise(points):
    """Build an ffmpeg eval expression: piecewise-linear in `t` over (t, value)."""
    if not points:
        return "0"
    if len(points) == 1:
        return str(int(round(points[0][1])))

    expr = str(int(round(points[-1][1])))
    for i in range(len(points) - 2, -1, -1):
        t0, v0 = points[i]
        t1, v1 = points[i + 1]
        v0i, v1i = int(round(v0)), int(round(v1))
        span = t1 - t0
        if span <= 0:
            seg = str(v0i)
        else:
            seg = f"({v0i}+({v1i}-{v0i})*(t-{t0:.3f})/{span:.3f})"
        expr = f"if(lt(t,{t1:.3f}),{seg},{expr})"
    # Hold the first value for any time before the first keyframe.
    first_t, first_v = points[0][0], int(round(points[0][1]))
    expr = f"if(lt(t,{first_t:.3f}),{first_v},{expr})"
    return expr


def _build_vf(data):
    """Return an ffmpeg -filter:v value (commas escaped) cropping to crop_w×crop_h
    while tracking the sampled face centre."""
    sw, sh = int(data['src_w']), int(data['src_h'])
    cw, ch = int(data['crop_w']), int(data['crop_h'])
    max_x, max_y = max(0, sw - cw), max(0, sh - ch)

    # Clamp each sampled centre to a valid top-left, then exponentially smooth.
    smooth, px, py = 0.4, None, None
    xs, ys = [], []
    for t, cx, cy in data.get('keyframes', []):
        x = min(max(cx - cw // 2, 0), max_x)
        y = min(max(cy - ch // 2, 0), max_y)
        if px is None:
            sx, sy = x, y
        else:
            sx = px + (x - px) * smooth
            sy = py + (y - py) * smooth
        sx = min(max(sx, 0), max_x)
        sy = min(max(sy, 0), max_y)
        px, py = sx, sy
        xs.append((t, sx))
        ys.append((t, sy))

    if xs:
        xe = _piecewise(_reduce(xs, thr=6))
        ye = _piecewise(_reduce(ys, thr=6))
    else:
        # No face found anywhere — static centre crop.
        xe = str(int(round(max_x / 2)))
        ye = str(int(round(max_y / 2)))

    vf = f"crop={cw}:{ch}:x={xe}:y={ye}"
    return vf.replace(",", "\\,")  # protect expression commas from the filtergraph parser


# --------------------------------------------------------------------------- #
# Public entry point
# --------------------------------------------------------------------------- #
def crop_clip(source_path: str, start_time: float, end_time: float,
              aspect_ratio: str, out_path: str) -> str:
    """Cut + face-aware vertical reframe + encode one highlight in a single pass."""
    json_path = out_path + ".analysis.json"

    # 1. Sparse face sampling in an isolated cv2 process.
    timeout = int(os.environ.get('SHORTS_REFRAME_TIMEOUT_SECONDS', '900'))
    proc = subprocess.run(
        [sys.executable, _WORKER, source_path, json_path, aspect_ratio,
         f"{start_time:.3f}", f"{end_time:.3f}"],
        capture_output=True, text=True, timeout=timeout,
    )
    if proc.returncode != 0 or not os.path.exists(json_path):
        raise RuntimeError(proc.stderr.strip() or 'face-sampling worker failed.')
    with open(json_path) as fh:
        data = json.load(fh)
    os.remove(json_path)

    # 2. Single ffmpeg pass: precise cut + tracked crop + high-quality H.264.
    vf = _build_vf(data)
    duration = max(0.1, float(end_time) - float(start_time))
    cmd = [
        _ffmpeg(), "-y", "-loglevel", "error",
        "-ss", f"{start_time:.3f}", "-i", source_path,
        "-t", f"{duration:.3f}",
        "-filter:v", vf,
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
        "-c:a", "aac", "-b:a", "128k",
        "-movflags", "+faststart",
        out_path,
    ]
    enc_timeout = int(os.environ.get('SHORTS_ENCODE_TIMEOUT_SECONDS', '1800'))
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=enc_timeout)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip() or 'ffmpeg crop/encode failed.')
    return out_path
