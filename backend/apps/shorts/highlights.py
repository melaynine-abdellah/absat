"""Find the most viral-worthy highlights in a transcript.

Logic ported from AI-Youtube-Shorts-Generator's highlight generator:
content-type detection, chunking for long videos, a virality-criteria prompt,
and score-based dedupe with overlap suppression. The LLM call is injected via
`llm_fn` so this drives our OpenRouter client (see services.py).
"""
import json
import re
from typing import Callable, Dict, List, Optional


LLMFn = Callable[[str], str]


CONTENT_TYPE_PROMPT = """Analyze this video transcript sample and classify the content type.
Choose one: podcast, interview, tutorial, lecture, commentary, debate, vlog, other.
Also estimate content density: low (mostly filler/chit-chat), medium, or high (dense info/stories).
Respond with JSON only: {"content_type": "...", "density": "..."}"""


VIRALITY_CRITERIA = """
Virality signals to prioritize (ranked by impact):
1. HOOK MOMENTS — statements that create immediate curiosity ("The secret is...", "Nobody talks about...", "I was completely wrong about...")
2. EMOTIONAL PEAKS — genuine surprise, laughter, anger, vulnerability, excitement; raw unscripted reactions
3. OPINION BOMBS — strong, polarizing or counter-intuitive statements that trigger agree/disagree
4. REVELATION MOMENTS — surprising facts, stats, or confessions that reframe how the viewer thinks
5. CONFLICT/TENSION — disagreement, pushback, or a problem being confronted head-on
6. QUOTABLE ONE-LINERS — a sentence that works as a standalone quote card
7. STORY PEAKS — the climax or twist of an anecdote; the payoff moment
8. PRACTICAL VALUE — a concrete tip, hack, or insight the viewer can immediately apply
"""


HIGHLIGHT_SYSTEM_PROMPT = """You are an elite short-form video editor who has studied thousands of viral clips on TikTok, Instagram Reels, and YouTube Shorts. You know exactly what makes viewers stop scrolling, watch to the end, and share.

{virality_criteria}

Content type: {content_type} | Density: {density}

Your task: identify the most viral-worthy highlights from the transcript.

Rules:
- Every highlight must open with a strong HOOK — a line that grabs attention within the first 3 seconds
- Duration sweet spot: 45-90 seconds. Go shorter (20-44s) only for a perfect standalone one-liner. Go longer (91-180s) only when a story arc needs full context to land
- Never cut mid-sentence or mid-thought — each clip must feel complete and self-contained
- Clips must not overlap significantly with each other
- Score 0-100 on viral potential (not general quality)
- {num_clips_instruction}
- start_time and end_time are in SECONDS, taken from the [Ns] markers in the transcript
- For each highlight, identify the single best "hook_sentence" — the opening line that would make someone stop scrolling
- Explain in one sentence why this clip is viral ("virality_reason").
- The transcript may show each line as `ORIGINAL || EN: english`. Use the English to judge the meaning, but ALWAYS write title, hook_sentence and virality_reason in the ORIGINAL language of the transcript (e.g. Arabic), never in English. The hook_sentence must be copied from the ORIGINAL text, not the English.

Respond ONLY with valid JSON (no markdown, no explanation):
{{"highlights":[{{"title":"string","start_time":float,"end_time":float,"score":int,"hook_sentence":"string","virality_reason":"string"}}]}}"""


CHUNK_SIZE_SECONDS = 1200       # 20-min chunks for long videos
LONG_VIDEO_THRESHOLD = 1800     # chunk videos longer than 30 min
CHUNK_OVERLAP_SECONDS = 60


def _parse_json_loose(raw: str) -> Dict:
    """LLMs sometimes wrap JSON in markdown fences — strip and parse."""
    text = (raw or "").strip()
    text = re.sub(r"^```(?:json)?\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1:
            return json.loads(text[start:end + 1])
        raise


def detect_content_type(transcript: Dict, llm_fn: LLMFn) -> Dict[str, str]:
    segments = transcript.get("segments", [])
    sample = " ".join(s["text"] for s in segments[:25])[:3000]
    prompt = f"{CONTENT_TYPE_PROMPT}\n\nTranscript sample:\n{sample}"
    try:
        return _parse_json_loose(llm_fn(prompt))
    except Exception:
        return {"content_type": "other", "density": "medium"}


def build_transcript_text(transcript: Dict) -> str:
    segments = transcript.get("segments", [])
    lines = []
    for s in segments:
        original = (s.get("text") or "").strip()
        english = (s.get("text_en") or "").strip()
        # Bilingual line when a translation is available: the model reads the
        # English to judge virality but answers in the original language.
        if english and english.lower() != original.lower():
            lines.append(f"[{s['start']:.1f}s] {original} || EN: {english}")
        else:
            lines.append(f"[{s['start']:.1f}s] {original}")
    return "\n".join(lines)


def chunk_transcript(transcript: Dict) -> List[Dict]:
    segments = transcript.get("segments", [])
    duration = transcript.get("duration", segments[-1]["end"] if segments else 0)
    chunks = []
    start = 0
    while start < duration:
        end = min(start + CHUNK_SIZE_SECONDS, duration)
        chunk_segs = [
            s for s in segments
            if s["start"] >= start and s["end"] <= end + CHUNK_OVERLAP_SECONDS
        ]
        if chunk_segs:
            chunk = dict(transcript)
            chunk["segments"] = chunk_segs
            chunk["duration"] = end - start
            chunk["_offset"] = start
            chunks.append(chunk)
        start += CHUNK_SIZE_SECONDS - CHUNK_OVERLAP_SECONDS
    return chunks


def call_highlight_llm(
    transcript_text: str,
    content_info: Dict,
    duration: float,
    num_clips: int,
    llm_fn: LLMFn,
    is_chunk: bool = False,
) -> Dict:
    # Ask for ~2× the target so dedupe has headroom, capped so the payload stays small.
    target = max(num_clips * 2, 5)
    natural_max = max(2 if is_chunk else 3, int(duration / 90))
    min_clips = min(target, natural_max, 8)
    system = HIGHLIGHT_SYSTEM_PROMPT.format(
        virality_criteria=VIRALITY_CRITERIA,
        content_type=content_info.get("content_type", "other"),
        density=content_info.get("density", "medium"),
        num_clips_instruction=f"Generate at least {min_clips} highlights",
    )
    full_prompt = f"{system}\n\nTranscript:\n{transcript_text}"
    return _parse_json_loose(llm_fn(full_prompt))


def dedupe_highlights(highlights: List[Dict]) -> List[Dict]:
    """Drop a highlight if it overlaps >50% with a higher-scoring one already kept."""
    highlights = sorted(highlights, key=lambda x: int(x.get("score", 0)), reverse=True)
    kept: List[Dict] = []
    for h in highlights:
        try:
            h_start = float(h["start_time"])
            h_end = float(h["end_time"])
        except (KeyError, TypeError, ValueError):
            continue
        if h_end <= h_start:
            continue
        h_dur = h_end - h_start
        overlapping = False
        for k in kept:
            latest_start = max(h_start, float(k["start_time"]))
            earliest_end = min(h_end, float(k["end_time"]))
            overlap = earliest_end - latest_start
            if overlap > 0 and overlap > 0.5 * h_dur:
                overlapping = True
                break
        if not overlapping:
            kept.append(h)
    return kept


def get_highlights(transcript: Dict, num_clips: int, llm_fn: LLMFn) -> Dict:
    """Return {highlights: [...], content_info: {...}} sorted by score."""
    duration = transcript.get("duration", 0)
    content_info = detect_content_type(transcript, llm_fn=llm_fn)
    print(
        f"[shorts/highlights] content={content_info.get('content_type')} "
        f"density={content_info.get('density')} duration={duration:.0f}s",
        flush=True,
    )

    if duration >= LONG_VIDEO_THRESHOLD:
        chunks = chunk_transcript(transcript)
        print(f"[shorts/highlights] long video — {len(chunks)} chunks", flush=True)
        all_highlights: List[Dict] = []
        for i, chunk in enumerate(chunks):
            offset = chunk.get("_offset", 0)
            text = build_transcript_text(chunk)
            result = call_highlight_llm(
                text, content_info, chunk["duration"], num_clips, llm_fn, is_chunk=True
            )
            for h in result.get("highlights", []):
                try:
                    h["start_time"] = float(h["start_time"]) + offset
                    h["end_time"] = float(h["end_time"]) + offset
                except (KeyError, TypeError, ValueError):
                    continue
                all_highlights.append(h)
        highlights = dedupe_highlights(all_highlights)
    else:
        text = build_transcript_text(transcript)
        result = call_highlight_llm(text, content_info, duration, num_clips, llm_fn)
        highlights = dedupe_highlights(result.get("highlights", []))

    return {"highlights": highlights, "content_info": content_info}
