"""Standalone face-sampling worker — run as its own process.

    python _reframe_worker.py <source> <out_json> <aspect_ratio> <start> <end>

Why a separate process: faster-whisper pulls in PyAV (`av`), and both `av` and
`cv2` bundle their own `libavdevice` dylib. Importing both in one process on
macOS triggers duplicate Objective-C class registration and a hard crash. So
cv2 lives only here and is never imported by the main pipeline process.

What it does (fast): seeks into the source clip and runs face detection on
SPARSE samples (~a couple per second, not every frame), emitting the largest
face's centre over time as JSON. It does NOT encode any video — the caller
turns this trajectory into a single high-quality ffmpeg crop pass. Sparse
sampling + no encode here is what makes the reframe fast and robust.
"""
import json
import sys


def _ratio(aspect_ratio: str) -> float:
    try:
        w, h = aspect_ratio.split(":")
        return float(w) / float(h)
    except (ValueError, ZeroDivisionError):
        return 9.0 / 16.0


def analyze(in_path, out_json, aspect_ratio, start, end, interval=0.4):
    import cv2  # imported only inside this isolated process

    cap = cv2.VideoCapture(in_path)
    if not cap.isOpened():
        raise RuntimeError(f"could not open {in_path}")

    src_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    src_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

    target_ratio = _ratio(aspect_ratio)
    if target_ratio < (src_w / src_h if src_h else 1):
        crop_h = src_h
        crop_w = int(crop_h * target_ratio)
    else:
        crop_w = src_w
        crop_h = int(crop_w / target_ratio)
    crop_w = max(2, crop_w - (crop_w % 2))
    crop_h = max(2, crop_h - (crop_h % 2))

    cascade = cv2.CascadeClassifier(
        cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    )

    if start > 0:
        cap.set(cv2.CAP_PROP_POS_MSEC, start * 1000.0)

    keyframes = []
    last_sample = -1e9
    while True:
        if not cap.grab():            # cheap: advance without decoding to RGB
            break
        pos = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000.0
        if end and pos > end:
            break
        if pos - last_sample < interval:
            continue
        ok, frame = cap.retrieve()    # decode only on sample frames
        if not ok:
            break
        last_sample = pos
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        faces = cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(40, 40))
        if len(faces) > 0:
            x, y, w, h = max(faces, key=lambda f: f[2] * f[3])
            keyframes.append([round(pos - start, 3), int(x + w // 2), int(y + h // 2)])

    cap.release()
    with open(out_json, "w") as fh:
        json.dump(
            {"src_w": src_w, "src_h": src_h, "crop_w": crop_w, "crop_h": crop_h,
             "keyframes": keyframes},
            fh,
        )


if __name__ == "__main__":
    if len(sys.argv) != 6:
        print("usage: _reframe_worker.py <source> <out_json> <aspect> <start> <end>", file=sys.stderr)
        sys.exit(2)
    try:
        analyze(sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), float(sys.argv[5]))
    except Exception as exc:  # noqa: BLE001
        print(f"reframe analysis failed: {exc}", file=sys.stderr)
        sys.exit(1)
