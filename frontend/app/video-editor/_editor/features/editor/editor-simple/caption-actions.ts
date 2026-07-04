/**
 * Caption helpers for the simplified editor-mode.
 *
 * Two ways captions appear (user choice): auto-transcription (reuses the proven
 * `/api/transcribe` + `generateCaptions` flow) or an imported SRT/VTT file. Both
 * funnel into the same caption track. The designcombo caption renderer draws
 * `details.words` (karaoke), with `offsetFrom = display.from - words[0].start`,
 * so we always rebuild `words` spanning the caption's own display range — that
 * keeps rendering consistent for imports and for in-panel text edits alike.
 */
import { dispatch } from "@designcombo/events";
import { ADD_ITEMS, EDIT_OBJECT } from "@designcombo/state";
import { generateId } from "@designcombo/timeline";
import type { ICaption, ITrackItem, ITrackItemsMap } from "@designcombo/types";
import { generateCaptions } from "../utils/captions";
import { loadFonts } from "../utils/fonts";
import type { Cue } from "./srt";

/** Platform brand font for rendered captions (Absat identity). */
export const CAPTION_FONT = {
  fontFamily: "Alakhbar",
  fontUrl: "/fonts/Alakhbar-Bold.ttf",
  fontSize: 64,
} as const;

const CONTAINER_WIDTH = 800;

/** Brand-blue karaoke colours, replacing designcombo's green/purple default. */
const BRAND_CAPTION_COLORS = {
  appearedColor: "#FFFFFF",
  activeColor: "#3F9BD0",
  activeFillColor: "transparent",
  color: "#FFFFFF",
};

/** Distribute words evenly across [fromMs, toMs] so highlight timing is sane. */
export function buildWords(text: string, fromMs: number, toMs: number) {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [{ word: "", start: fromMs, end: toMs }];
  const span = Math.max(toMs - fromMs, tokens.length);
  const step = span / tokens.length;
  return tokens.map((word, i) => ({
    word,
    start: Math.round(fromMs + i * step),
    end: Math.round(fromMs + (i + 1) * step),
  }));
}

/** Force a caption's colours to the brand palette (mutates a copy). */
function brandize(caption: ICaption): ICaption {
  return {
    ...caption,
    details: { ...caption.details, ...BRAND_CAPTION_COLORS },
  } as ICaption;
}

/** Build a caption track item from a parsed SRT/VTT cue. */
function captionFromCue(cue: Cue, sourceUrl: string, parentId: string, displayFrom: number): ICaption {
  const from = displayFrom + cue.start;
  const to = displayFrom + cue.end;
  return {
    id: generateId(),
    type: "caption",
    name: "Caption",
    display: { from, to },
    metadata: { sourceUrl, parentId },
    details: {
      ...BRAND_CAPTION_COLORS,
      backgroundColor: "transparent",
      borderColor: "#000000",
      borderWidth: 5,
      text: cue.text,
      fontSize: CAPTION_FONT.fontSize,
      width: CONTAINER_WIDTH,
      fontFamily: CAPTION_FONT.fontFamily,
      fontUrl: CAPTION_FONT.fontUrl,
      textAlign: "center",
      linesPerCaption: 1,
      words: buildWords(cue.text, from, to),
    } as unknown,
  } as ICaption;
}

/** Add a set of captions to the timeline as a dedicated caption track. */
function dispatchCaptions(captions: ICaption[]) {
  if (captions.length === 0) return;
  dispatch(ADD_ITEMS, {
    payload: {
      trackItems: captions,
      tracks: [
        {
          id: generateId(),
          items: captions.map((c) => c.id),
          type: "caption",
          name: "Captions",
        },
      ],
    },
  });
}

/** The main (first) video track item — captions hang off it. */
export function findMainVideo(trackItemsMap: ITrackItemsMap): ITrackItem | undefined {
  return Object.values(trackItemsMap).find((it) => it.type === "video");
}

/** Existing caption track items, ordered by start time. */
export function listCaptions(trackItemsMap: ITrackItemsMap): ITrackItem[] {
  return Object.values(trackItemsMap)
    .filter((it) => it.type === "caption")
    .sort((a, b) => a.display.from - b.display.from);
}

async function fetchTranscript(src: string, targetLanguage: string): Promise<any> {
  const res = await fetch("/api/transcribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: src, targetLanguage }),
  });
  if (!res.ok) throw new Error("transcription failed");
  const data = await res.json();
  const jsonRes = await fetch(data.transcribe.url);
  if (!jsonRes.ok) throw new Error("could not load transcript");
  return jsonRes.json();
}

/** Auto-generate captions for a media source via transcription. */
export async function autoGenerateCaptions(opts: {
  src: string;
  parentId: string;
  displayFrom: number;
  targetLanguage: string;
}): Promise<number> {
  await loadFonts([{ name: CAPTION_FONT.fontFamily, url: CAPTION_FONT.fontUrl }]);
  const jsonData = await fetchTranscript(opts.src, opts.targetLanguage);
  const captions = generateCaptions(
    { ...jsonData, sourceUrl: opts.src },
    { ...CAPTION_FONT },
    {
      containerWidth: CONTAINER_WIDTH,
      linesPerCaption: 1,
      parentId: opts.parentId,
      displayFrom: opts.displayFrom,
    },
  ).map(brandize);
  dispatchCaptions(captions);
  return captions.length;
}

/** Import captions from parsed SRT/VTT cues. */
export async function importCaptions(opts: {
  cues: Cue[];
  parentId: string;
  displayFrom: number;
  sourceUrl: string;
}): Promise<number> {
  await loadFonts([{ name: CAPTION_FONT.fontFamily, url: CAPTION_FONT.fontUrl }]);
  const captions = opts.cues.map((cue) =>
    captionFromCue(cue, opts.sourceUrl, opts.parentId, opts.displayFrom),
  );
  dispatchCaptions(captions);
  return captions.length;
}

/** Edit a caption's text in place, rebuilding `words` so the render updates. */
export function updateCaptionText(item: ITrackItem, text: string) {
  dispatch(EDIT_OBJECT, {
    payload: {
      [item.id]: {
        details: {
          text,
          words: buildWords(text, item.display.from, item.display.to),
        },
      },
    },
  });
}
