'use client'

/**
 * Isometric line drawings for the feature grid: boxes drawn as outlines, the faces in shadow
 * dotted, one part of each scene in the accent. Each scene is a list of boxes in grid units;
 * they are painted far to near, filled with the page colour so nearer boxes hide what is behind.
 */

export type Box = { x: number; y: number; z: number; w: number; d: number; h: number; hot?: boolean; float?: boolean }

const C = Math.cos(Math.PI / 6)
const S = 0.5
const U = 15 // px per unit

function pt(x: number, y: number, z: number) {
  return `${((x - y) * C * U).toFixed(1)},${((x + y) * S * U - z * U).toFixed(1)}`
}

function poly(points: [number, number, number][]) {
  return points.map((p) => pt(...p)).join(' ')
}

function BoxShape({ b }: { b: Box }) {
  const { x, y, z, w, d, h } = b
  const top: [number, number, number][] = [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]
  const left: [number, number, number][] = [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]
  const right: [number, number, number][] = [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]
  const stroke = b.hot ? 'var(--accent)' : 'var(--iso-line)'
  return (
    <g data-iso-box data-hot={b.hot ? '' : undefined} data-float={b.float ? '' : undefined}>
      <polygon points={poly(left)} fill="var(--iso-fill)" stroke={stroke} strokeWidth={1} strokeDasharray={b.hot ? undefined : '1.5 2.5'} />
      <polygon points={poly(right)} fill="var(--iso-fill)" stroke={stroke} strokeWidth={1} />
      <polygon points={poly(top)} fill="var(--iso-fill)" stroke={stroke} strokeWidth={1} />
    </g>
  )
}

/** The drawing's frame: every corner projected, plus room for the floating part to rise. */
function frame(boxes: Box[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const b of boxes) for (const dx of [0, b.w]) for (const dy of [0, b.d]) for (const dz of [0, b.h]) {
    const [sx, sy] = pt(b.x + dx, b.y + dy, b.z + dz).split(',').map(Number)
    x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy)
  }
  const pad = 14
  return `${x0 - pad} ${y0 - pad - 10} ${x1 - x0 + pad * 2} ${y1 - y0 + pad * 2 + 10}`
}

export function Scene({ boxes }: { boxes: Box[] }) {
  const view = frame(boxes)
  const sorted = [...boxes].sort((a, b) => a.x + a.w / 2 + a.y + a.d / 2 + a.z * 0.01 - (b.x + b.w / 2 + b.y + b.d / 2 + b.z * 0.01))
  return (
    <svg viewBox={view} className="h-full w-full overflow-visible" aria-hidden="true" strokeLinejoin="round">
      {sorted.map((b, i) => <BoxShape key={i} b={b} />)}
    </svg>
  )
}

/** Templates: three sheets stacked and offset, the top one in the accent. */
const templates: Box[] = [
  { x: 0, y: 0, z: 0, w: 7, d: 5, h: 0.4 },
  { x: 0.9, y: -0.9, z: 1.6, w: 7, d: 5, h: 0.4 },
  { x: 1.8, y: -1.8, z: 3.2, w: 7, d: 5, h: 0.4, hot: true, float: true },
]

/** Media library: a 3×3 shelf of low blocks, one taller in the accent. */
const media: Box[] = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => {
  const hot = i === 1 && j === 1
  return { x: i * 3.2, y: j * 3.2, z: 0, w: 2.6, d: 2.6, h: hot ? 3.4 : [0.6, 1.2, 0.9][(i + j) % 3], hot, float: hot }
}))

/** Transcription: a waveform of thin slabs, the loudest in the accent. */
const transcription: Box[] = [2, 3.5, 5, 3, 6.5, 4.5, 3, 4, 2].map((h, i) => ({ x: i * 1.2, y: 0, z: 0, w: 0.45, d: 3.2, h, hot: i === 4 }))

/** Translation: a source block, a bridge, and the target block in the accent. */
const translation: Box[] = [
  { x: 0, y: 0, z: 0, w: 3.4, d: 3.4, h: 3.4 },
  { x: 3.4, y: 1.1, z: 1.2, w: 3.2, d: 1.2, h: 0.5 },
  { x: 6.6, y: 0, z: 0, w: 3.4, d: 3.4, h: 3.4, hot: true, float: true },
]

/** Dubbing & voice: levels rising step by step, the last one in the accent. */
const dubbing: Box[] = [1, 2, 3, 4, 5.4].map((h, i) => ({ x: i * 2, y: 0, z: 0, w: 1.6, d: 3, h, hot: i === 4 }))

/** AI assistant: a block cut into slices, one lifted out in the accent. */
const ai: Box[] = [0, 1, 2, 3, 4].map((i) => ({ x: 0, y: i * 1.15, z: i === 2 ? 2.8 : 0, w: 5, d: 0.95, h: 4.2, hot: i === 2, float: i === 2 }))

/** One wide slab, its top edge in the accent: the contact card. */
const envelope: Box[] = [
  { x: 0, y: 0, z: 0, w: 7, d: 7, h: 2 },
  { x: 0, y: 0, z: 2, w: 7, d: 7, h: 0.18, hot: true },
]

/** A cube standing on a plate: everything in one place. */
const unified: Box[] = [
  { x: 0, y: 0, z: 0, w: 8, d: 8, h: 0.25 },
  { x: 2.4, y: 2.4, z: 0.25, w: 3.2, d: 3.2, h: 3.2, hot: true },
]

/** Two cubes side by side, one in the accent: separate tools. */
const separate: Box[] = [
  { x: 0, y: 0, z: 0, w: 3, d: 3, h: 3, hot: true },
  { x: 3.6, y: -0.6, z: 0, w: 3, d: 3, h: 3 },
]

/** A wide board with a strip on it: the video studio's timeline. */
const videoKit: Box[] = [
  { x: 0, y: 0, z: 0, w: 9, d: 5, h: 0.3 },
  { x: 0.8, y: 0.8, z: 0.3, w: 4.5, d: 1.1, h: 0.5, hot: true },
  { x: 5.8, y: 0.8, z: 0.3, w: 2.4, d: 2.4, h: 1.6 },
]

/** A thin sheet with one edge in the accent: the photo studio's canvas. */
const photoKit: Box[] = [
  { x: 0, y: 0, z: 0, w: 8, d: 5.5, h: 0.35 },
  { x: 0, y: 5.5, z: 0, w: 8, d: 0.5, h: 0.6, hot: true },
]

export const ISO_SCENES = {
  envelope: () => <Scene boxes={envelope} />,
  unified: () => <Scene boxes={unified} />,
  separate: () => <Scene boxes={separate} />,
  videoKit: () => <Scene boxes={videoKit} />,
  photoKit: () => <Scene boxes={photoKit} />,
  templates: () => <Scene boxes={templates} />,
  media: () => <Scene boxes={media} />,
  transcription: () => <Scene boxes={transcription} />,
  translation: () => <Scene boxes={translation} />,
  dubbing: () => <Scene boxes={dubbing} />,
  ai: () => <Scene boxes={ai} />,
}
export type IsoScene = keyof typeof ISO_SCENES
