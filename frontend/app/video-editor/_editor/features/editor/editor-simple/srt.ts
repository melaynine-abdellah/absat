/**
 * Minimal SRT / WebVTT parser used by the simplified editor-mode caption import.
 *
 * Editors can bring their own subtitle file instead of auto-transcribing. We only
 * need cue timing + text — styling/word timing is rebuilt by `caption-actions.ts`
 * so the designcombo caption renderer (which reads `details.words`) stays happy.
 */

export interface Cue {
  /** Start time in milliseconds. */
  start: number;
  /** End time in milliseconds. */
  end: number;
  text: string;
}

/** Parse a single `HH:MM:SS,mmm` / `HH:MM:SS.mmm` / `MM:SS.mmm` stamp to ms. */
function stampToMs(raw: string): number | null {
  const m = raw.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})$/);
  if (!m) return null;
  const [, h, mm, ss, ms] = m;
  const hours = h ? Number(h) : 0;
  return (
    hours * 3_600_000 +
    Number(mm) * 60_000 +
    Number(ss) * 1_000 +
    Number(ms.padEnd(3, "0"))
  );
}

/**
 * Parse SRT or VTT text into an ordered list of cues (ms). Tolerant of:
 * a leading `WEBVTT` header, optional numeric index lines, CRLF, and either
 * comma or dot millisecond separators.
 */
export function parseCaptionFile(input: string): Cue[] {
  const text = input.replace(/\r\n?/g, "\n").replace(/^WEBVTT.*?\n/, "");
  const blocks = text.split(/\n{2,}/);
  const cues: Cue[] = [];

  for (const block of blocks) {
    const lines = block.split("\n").filter((l) => l.trim().length > 0);
    if (lines.length === 0) continue;

    // Find the timing line (contains "-->"); skip a leading numeric index.
    const timingIdx = lines.findIndex((l) => l.includes("-->"));
    if (timingIdx === -1) continue;

    const [from, to] = lines[timingIdx].split("-->");
    const start = stampToMs(from);
    const end = stampToMs((to ?? "").split(/\s+/)[0] ?? "");
    if (start === null || end === null || end <= start) continue;

    const body = lines
      .slice(timingIdx + 1)
      .join(" ")
      // strip VTT inline tags like <c> / <00:00:01.000>
      .replace(/<[^>]+>/g, "")
      .trim();
    if (!body) continue;

    cues.push({ start, end, text: body });
  }

  return cues.sort((a, b) => a.start - b.start);
}
