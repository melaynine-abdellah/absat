import type { MaskData } from '../DesignCanvas'

/** Long-edge cap for the stored mask bitmap — keeps dataURL size reasonable. */
export const MASK_MAX_DIM = 1600

/** Compute the mask bitmap resolution for a given source image, capped. */
export function maskDimsFor(imgW: number, imgH: number): { w: number; h: number } {
  const longest = Math.max(imgW, imgH)
  const scale = longest > MASK_MAX_DIM ? MASK_MAX_DIM / longest : 1
  return { w: Math.max(1, Math.round(imgW * scale)), h: Math.max(1, Math.round(imgH * scale)) }
}

/** True when the mask carries something that actually changes the image. */
export function maskIsActive(mask?: MaskData): boolean {
  if (!mask) return false
  return !!mask.bitmap || mask.invert === true
}

/**
 * Build the **hide-map** canvas for an element of size `w×h`: alpha encodes how
 * much each pixel is hidden (opaque = fully hidden), with feather / density /
 * invert applied live. Draw the result with `globalCompositeOperation =
 * 'destination-out'` over any element (shape, text, image) to punch the mask
 * through it. Returns `null` when the mask doesn't change anything.
 */
export function buildHideCanvas(
  maskBitmap: HTMLImageElement | null,
  w: number,
  h: number,
  mask: MaskData | undefined,
): HTMLCanvasElement | null {
  const invert = mask?.invert === true
  if ((!maskBitmap && !invert) || w < 1 || h < 1) return null

  const feather = Math.max(0, mask?.feather ?? 0)
  const density = Math.min(100, Math.max(0, mask?.density ?? 100)) / 100

  let hide = document.createElement('canvas')
  hide.width = Math.round(w); hide.height = Math.round(h)
  let hctx = hide.getContext('2d')!
  if (maskBitmap) {
    if (feather > 0) hctx.filter = `blur(${feather}px)`
    hctx.drawImage(maskBitmap, 0, 0, hide.width, hide.height)
    hctx.filter = 'none'
  }

  if (invert) {
    const inv = document.createElement('canvas')
    inv.width = hide.width; inv.height = hide.height
    const ictx = inv.getContext('2d')!
    ictx.fillStyle = '#000'
    ictx.fillRect(0, 0, inv.width, inv.height)
    ictx.globalCompositeOperation = 'destination-out'
    ictx.drawImage(hide, 0, 0)
    hide = inv; hctx = ictx
  }

  if (density < 1) {
    // Scale the hide strength down (Photoshop "Density").
    const scaled = document.createElement('canvas')
    scaled.width = hide.width; scaled.height = hide.height
    const sctx = scaled.getContext('2d')!
    sctx.globalAlpha = density
    sctx.drawImage(hide, 0, 0)
    return scaled
  }
  return hide
}

/**
 * The mask bitmap is an **alpha hide-map**: transparent where the image stays
 * visible, opaque (black) where it's hidden, with partial alpha for soft
 * edges. This lets us composite with a single `destination-out` draw (no
 * per-pixel work), and feather/density/invert are applied live and
 * non-destructively at composite time.
 */
export function compositeMaskedImage(
  img: HTMLImageElement,
  maskBitmap: HTMLImageElement | null,
  mask: MaskData | undefined,
): HTMLCanvasElement | HTMLImageElement {
  const invert = mask?.invert === true
  if (!maskBitmap && !invert) return img

  const w = img.naturalWidth  || img.width
  const h = img.naturalHeight || img.height
  if (!w || !h) return img

  const feather = Math.max(0, mask?.feather ?? 0)
  const density = Math.min(100, Math.max(0, mask?.density ?? 100)) / 100

  // ── Build the hide-map (alpha = how much each pixel is hidden) ──────────────
  let hide = document.createElement('canvas')
  hide.width = w; hide.height = h
  let hctx = hide.getContext('2d')!
  if (maskBitmap) {
    if (feather > 0) hctx.filter = `blur(${feather}px)`
    hctx.drawImage(maskBitmap, 0, 0, w, h)
    hctx.filter = 'none'
  }

  if (invert) {
    // Swap hidden <-> visible: opaque-black everywhere minus the current hide map.
    const inv = document.createElement('canvas')
    inv.width = w; inv.height = h
    const ictx = inv.getContext('2d')!
    ictx.fillStyle = '#000'
    ictx.fillRect(0, 0, w, h)
    ictx.globalCompositeOperation = 'destination-out'
    ictx.drawImage(hide, 0, 0)
    hide = inv
    hctx = ictx
  }

  // ── Composite: image minus the hidden region ───────────────────────────────
  const out = document.createElement('canvas')
  out.width = w; out.height = h
  const ctx = out.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  // Density scales how strongly the hidden region is removed (Photoshop "Density").
  ctx.globalAlpha = density
  ctx.globalCompositeOperation = 'destination-out'
  ctx.drawImage(hide, 0, 0)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'

  return out
}
