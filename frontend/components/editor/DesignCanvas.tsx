'use client'

import { useRef, useState, useEffect, useMemo } from 'react'
import {
  Stage, Layer, Rect, Text, Image as KonvaImage,
  Circle, Transformer, Line, Group,
} from 'react-konva'
import Konva from 'konva'
import { type Tool } from './ToolPanel'
import { compositeMaskedImage, buildHideCanvas, maskIsActive } from './mask/maskUtils'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DesignElement {
  id:            string
  type:          'rect' | 'circle' | 'text' | 'image' | 'line'
  x:             number
  y:             number
  width?:        number
  height?:       number
  radius?:       number
  fill?:         string
  stroke?:       string
  strokeWidth?:  number
  opacity?:      number
  text?:         string
  fontSize?:     number
  fontStyle?:    string
  fontFamily?:   string
  align?:        'left' | 'center' | 'right'
  lineHeight?:   number
  letterSpacing?: number
  draggable?:    boolean
  src?:          string
  rotation?:     number
  cornerRadius?: number
  visible?:      boolean
  locked?:       boolean
  name?:         string
  points?:       number[]
  shadowEnabled?: boolean
  shadowColor?:  string
  shadowBlur?:   number
  shadowOffsetX?: number
  shadowOffsetY?: number
  // Compositing & color adjustments
  globalCompositeOperation?: string                 // blend mode
  brightness?:   number                             // -100..100 (UI scale)
  contrast?:     number                             // -100..100 (UI scale)
  saturation?:   number                             // -100..100 (UI scale)
  hue?:          number                             // 0..359
  blur?:         number                             // 0..40 px
  grayscale?:    boolean
  maskShape?:    'none' | 'circle' | 'rounded'      // legacy quick clip mask
  mask?:         MaskData                            // Photoshop-style layer mask
}

/**
 * Non-destructive layer mask (Photoshop-style). The source image is never
 * modified — the mask is a separate grayscale bitmap (white = visible,
 * black = hidden) plus live, re-editable feather / density / invert params,
 * all stored on the element so they survive save/load.
 */
export interface MaskData {
  bitmap?:  string | null   // dataURL, grayscale. Absent/null = no painted mask
  mw?:      number          // bitmap pixel width  (for scaling onto the image)
  mh?:      number          // bitmap pixel height
  feather?: number          // 0..200 — gaussian blur (image px) softening the edge
  density?: number          // 0..100 — overall mask strength (100 = full hide)
  invert?:  boolean         // swap hidden / visible
}

export type ExportFn = (pixelRatio: number, mimeType: string) => string

export interface LayerPermissions {
  text:  boolean
  image: boolean
  color: boolean
  props: boolean
}

const ALL_PERMS: LayerPermissions = { text: true, image: true, color: true, props: true }
const NO_PERMS:  LayerPermissions = { text: false, image: false, color: false, props: false }

interface DesignCanvasProps {
  width:          number
  height:         number
  zoom:           number
  activeTool:     Tool
  elements:       DesignElement[]
  selectedId:     string | null
  onSelect:       (id: string | null) => void
  onChange:       (elements: DesignElement[]) => void
  onExportReady:  (fn: ExportFn) => void
  bgColor?:       string
  editableLayers?: Record<string, LayerPermissions>
  isEditor?:      boolean
  onContextMenu?: (x: number, y: number, elementId: string | null) => void
}

// ─── Per-element component factory ────────────────────────────────────────────

const TR_STYLE = {
  anchorFill:         '#3F9BD0',
  anchorStroke:       '#07070A',
  anchorSize:         9,
  anchorCornerRadius: 4,
  anchorStrokeWidth:  1.5,
  borderStroke:       '#3F9BD0',
  borderStrokeWidth:  1.5,
  borderDash:         [5, 3] as number[],
  rotateAnchorOffset: 24,
  rotationSnaps:      [0, 45, 90, 135, 180, 225, 270, 315],
  padding:            4,
  keepRatio:          false,
}

function useElementImage(src?: string) {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    if (!src) { setImg(null); return }
    const image = new window.Image()
    image.crossOrigin = 'anonymous'
    image.src = src
    image.onload = () => setImg(image)
  }, [src])
  return img
}

// ─── RectElement ──────────────────────────────────────────────────────────────
function RectElement({
  el, isSelected, onSelect, onUpdate, activeTool, perms,
}: {
  el: DesignElement
  isSelected: boolean
  onSelect: () => void
  onUpdate: (u: Partial<DesignElement>) => void
  activeTool: Tool
  perms: LayerPermissions
}) {
  const ref = useRef<Konva.Rect>(null)
  const tr  = useRef<Konva.Transformer>(null)
  const canInteract = (perms.props || perms.color) && !el.locked
  const showTransformer = isSelected && perms.props && !el.locked

  useEffect(() => {
    if (showTransformer && tr.current && ref.current) {
      tr.current.nodes([ref.current])
      tr.current.getLayer()?.batchDraw()
    }
  }, [showTransformer])

  return (
    <>
      <Rect
        ref={ref}
        id={el.id}
        x={el.x} y={el.y}
        width={el.width ?? 120}
        height={el.height ?? 80}
        fill={el.fill ?? '#3B5BDB'}
        stroke={el.stroke ?? 'transparent'}
        strokeWidth={el.strokeWidth ?? 0}
        cornerRadius={el.cornerRadius ?? 0}
        opacity={el.opacity ?? 1}
        rotation={el.rotation ?? 0}
        globalCompositeOperation={el.globalCompositeOperation as never}
        listening={canInteract}
        draggable={activeTool === 'select' && !el.locked && perms.props}
        shadowEnabled={el.shadowEnabled}
        shadowColor={el.shadowColor}
        shadowBlur={el.shadowBlur}
        shadowOffsetX={el.shadowOffsetX}
        shadowOffsetY={el.shadowOffsetY}
        onClick={onSelect}
        onTap={onSelect}
        onDragEnd={(e) => onUpdate({ x: e.target.x(), y: e.target.y() })}
        onTransformEnd={() => {
          const n = ref.current!
          onUpdate({
            x: n.x(), y: n.y(),
            width:  Math.max(4, n.width()  * n.scaleX()),
            height: Math.max(4, n.height() * n.scaleY()),
            rotation: n.rotation(),
          })
          n.scaleX(1); n.scaleY(1)
        }}
      />
      {showTransformer && <Transformer ref={tr} {...TR_STYLE} />}
    </>
  )
}

// ─── CircleElement ────────────────────────────────────────────────────────────
function CircleElement({
  el, isSelected, onSelect, onUpdate, activeTool, perms,
}: {
  el: DesignElement
  isSelected: boolean
  onSelect: () => void
  onUpdate: (u: Partial<DesignElement>) => void
  activeTool: Tool
  perms: LayerPermissions
}) {
  const ref = useRef<Konva.Circle>(null)
  const tr  = useRef<Konva.Transformer>(null)
  const canInteract = (perms.props || perms.color) && !el.locked
  const showTransformer = isSelected && perms.props && !el.locked

  useEffect(() => {
    if (showTransformer && tr.current && ref.current) {
      tr.current.nodes([ref.current])
      tr.current.getLayer()?.batchDraw()
    }
  }, [showTransformer])

  return (
    <>
      <Circle
        ref={ref}
        id={el.id}
        x={el.x} y={el.y}
        radius={el.radius ?? 50}
        fill={el.fill ?? '#3B5BDB'}
        stroke={el.stroke ?? 'transparent'}
        strokeWidth={el.strokeWidth ?? 0}
        opacity={el.opacity ?? 1}
        rotation={el.rotation ?? 0}
        globalCompositeOperation={el.globalCompositeOperation as never}
        listening={canInteract}
        draggable={activeTool === 'select' && !el.locked && perms.props}
        shadowEnabled={el.shadowEnabled}
        shadowColor={el.shadowColor}
        shadowBlur={el.shadowBlur}
        shadowOffsetX={el.shadowOffsetX}
        shadowOffsetY={el.shadowOffsetY}
        onClick={onSelect}
        onTap={onSelect}
        onDragEnd={(e) => onUpdate({ x: e.target.x(), y: e.target.y() })}
        onTransformEnd={() => {
          const n = ref.current!
          onUpdate({
            x: n.x(), y: n.y(),
            radius: Math.max(4, (el.radius ?? 50) * Math.max(n.scaleX(), n.scaleY())),
            rotation: n.rotation(),
          })
          n.scaleX(1); n.scaleY(1)
        }}
      />
      {showTransformer && <Transformer ref={tr} {...TR_STYLE} />}
    </>
  )
}

// ─── TextElement ──────────────────────────────────────────────────────────────
function TextElement({
  el, isSelected, onSelect, onUpdate, activeTool, zoom, stageRef, onEditStart, onEditEnd, perms,
}: {
  el: DesignElement
  isSelected: boolean
  onSelect: () => void
  onUpdate: (u: Partial<DesignElement>) => void
  activeTool: Tool
  zoom: number
  stageRef: React.RefObject<Konva.Stage | null>
  onEditStart: () => void
  onEditEnd: () => void
  perms: LayerPermissions
}) {
  const ref = useRef<Konva.Text>(null)
  const tr  = useRef<Konva.Transformer>(null)
  const canInteract = (perms.props || perms.text || perms.color) && !el.locked
  const showTransformer = isSelected && perms.props && !el.locked

  useEffect(() => {
    if (showTransformer && tr.current && ref.current) {
      tr.current.nodes([ref.current])
      tr.current.getLayer()?.batchDraw()
    }
  }, [showTransformer])

  function startEdit() {
    if (el.locked || !perms.text || !ref.current || !stageRef.current) return
    const textNode = ref.current
    textNode.hide()
    if (tr.current) tr.current.visible(false)
    textNode.getLayer()?.batchDraw()
    onEditStart()

    const stageBox = stageRef.current.container().getBoundingClientRect()
    const absPos   = textNode.getAbsolutePosition()
    const rotation = textNode.rotation()

    const ta = document.createElement('textarea')
    ta.value = el.text ?? ''
    ta.style.cssText = `
      position: fixed;
      top: ${stageBox.top + absPos.y}px;
      left: ${stageBox.left + absPos.x}px;
      width: ${Math.max(120, (el.width ?? 400)) * zoom}px;
      min-height: ${(el.fontSize ?? 28) * zoom * 1.4}px;
      font-size: ${(el.fontSize ?? 28) * zoom}px;
      font-family: ${el.fontFamily ?? 'Arial, sans-serif'};
      font-style: ${(el.fontStyle ?? '').includes('italic') ? 'italic' : 'normal'};
      font-weight: ${(el.fontStyle ?? '').includes('bold') ? 'bold' : 'normal'};
      text-align: ${el.align ?? 'left'};
      color: ${el.fill ?? '#FFFFFF'};
      background: rgba(0,0,0,0.01);
      border: 2px solid rgba(var(--accent-rgb),0.8);
      border-radius: 2px;
      outline: none;
      resize: none;
      overflow: hidden;
      line-height: ${el.lineHeight ?? 1.25};
      letter-spacing: ${el.letterSpacing ?? 0}px;
      padding: 0 2px;
      margin: 0;
      z-index: 9999;
      transform-origin: top left;
      transform: rotate(${rotation}deg);
      box-sizing: border-box;
    `
    document.body.appendChild(ta)
    ta.focus()
    ta.select()

    const resize = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px' }
    ta.addEventListener('input', resize)
    resize()

    const finish = () => {
      const newText = ta.value.trim() || 'Text'
      textNode.show()
      if (tr.current) tr.current.visible(true)
      textNode.getLayer()?.batchDraw()
      if (document.body.contains(ta)) document.body.removeChild(ta)
      onEditEnd()
      onUpdate({ text: newText })
    }

    ta.addEventListener('blur', finish, { once: true })
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') ta.blur()
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ta.blur() }
      e.stopPropagation()
    })
  }

  return (
    <>
      <Text
        ref={ref}
        id={el.id}
        x={el.x} y={el.y}
        width={el.width ?? 400}
        text={el.text ?? 'Text'}
        fontSize={el.fontSize ?? 28}
        fontFamily={el.fontFamily ?? 'Arial, sans-serif'}
        fontStyle={el.fontStyle ?? 'normal'}
        fill={el.fill ?? '#FFFFFF'}
        align={el.align ?? 'left'}
        lineHeight={el.lineHeight ?? 1.25}
        letterSpacing={el.letterSpacing ?? 0}
        opacity={el.opacity ?? 1}
        rotation={el.rotation ?? 0}
        globalCompositeOperation={el.globalCompositeOperation as never}
        listening={canInteract}
        draggable={activeTool === 'select' && !el.locked && perms.props}
        shadowEnabled={el.shadowEnabled}
        shadowColor={el.shadowColor}
        shadowBlur={el.shadowBlur}
        shadowOffsetX={el.shadowOffsetX}
        shadowOffsetY={el.shadowOffsetY}
        onClick={onSelect}
        onTap={onSelect}
        onDblClick={perms.text && !el.locked ? startEdit : undefined}
        onDblTap={perms.text && !el.locked ? startEdit : undefined}
        onDragEnd={(e) => onUpdate({ x: e.target.x(), y: e.target.y() })}
        onTransformEnd={() => {
          const n = ref.current!
          onUpdate({
            x: n.x(), y: n.y(),
            fontSize: Math.max(8, (el.fontSize ?? 28) * n.scaleX()),
            width: Math.max(60, n.width() * n.scaleX()),
            rotation: n.rotation(),
          })
          n.scaleX(1); n.scaleY(1)
        }}
      />
      {showTransformer && (
        <Transformer
          ref={tr}
          {...TR_STYLE}
          enabledAnchors={['middle-left', 'middle-right', 'top-left', 'top-right', 'bottom-left', 'bottom-right']}
        />
      )}
    </>
  )
}

// ─── ImageElement ─────────────────────────────────────────────────────────────
function ImageElement({
  el, isSelected, onSelect, onUpdate, activeTool, perms,
}: {
  el: DesignElement
  isSelected: boolean
  onSelect: () => void
  onUpdate: (u: Partial<DesignElement>) => void
  activeTool: Tool
  perms: LayerPermissions
}) {
  const imgEl    = useElementImage(el.src)
  const maskImg  = useElementImage(el.mask?.bitmap ?? undefined)
  const groupRef = useRef<Konva.Group>(null)
  const imgRef   = useRef<Konva.Image>(null)
  const tr       = useRef<Konva.Transformer>(null)
  const canInteract = (perms.props || perms.image) && !el.locked
  const showTransformer = isSelected && perms.props && !el.locked

  const w = el.width  ?? imgEl?.naturalWidth  ?? 0
  const h = el.height ?? imgEl?.naturalHeight ?? 0

  // Non-destructively composite the source image with its layer mask.
  const displayImage = useMemo(
    () => (imgEl ? compositeMaskedImage(imgEl, maskImg, el.mask) : null),
    [imgEl, maskImg, el.mask?.bitmap, el.mask?.feather, el.mask?.density, el.mask?.invert],
  )

  // Build the active filter chain from the colour-adjustment props
  const filters = useMemo(() => {
    const f: (typeof Konva.Filters.Blur)[] = []
    if (el.brightness)             f.push(Konva.Filters.Brighten)
    if (el.contrast)               f.push(Konva.Filters.Contrast)
    if (el.saturation || el.hue)   f.push(Konva.Filters.HSL)
    if (el.blur)                   f.push(Konva.Filters.Blur)
    if (el.grayscale)              f.push(Konva.Filters.Grayscale)
    return f
  }, [el.brightness, el.contrast, el.saturation, el.hue, el.blur, el.grayscale])

  useEffect(() => {
    if (showTransformer && tr.current && groupRef.current) {
      tr.current.nodes([groupRef.current])
      tr.current.getLayer()?.batchDraw()
    }
  }, [showTransformer, imgEl])

  // Filters only take effect on a cached node — (re)cache whenever inputs change
  useEffect(() => {
    const node = imgRef.current
    if (!node || !displayImage) return
    if (filters.length) node.cache()
    else node.clearCache()
    node.getLayer()?.batchDraw()
  }, [displayImage, filters, w, h, el.brightness, el.contrast, el.saturation, el.hue, el.blur, el.grayscale])

  if (!imgEl || !displayImage) return null

  // Clip mask — drawn in the group's local coordinate space (image sits at 0,0)
  const clipFunc =
    el.maskShape === 'circle'
      ? (ctx: Konva.Context) => {
          ctx.beginPath()
          ctx.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2, false)
          ctx.closePath()
        }
      : el.maskShape === 'rounded'
      ? (ctx: Konva.Context) => {
          const r = Math.min(w, h) * 0.12
          ctx.beginPath()
          ctx.moveTo(r, 0)
          ctx.arcTo(w, 0, w, h, r)
          ctx.arcTo(w, h, 0, h, r)
          ctx.arcTo(0, h, 0, 0, r)
          ctx.arcTo(0, 0, w, 0, r)
          ctx.closePath()
        }
      : undefined

  return (
    <>
      <Group
        ref={groupRef}
        id={el.id}
        x={el.x} y={el.y}
        rotation={el.rotation ?? 0}
        opacity={el.opacity ?? 1}
        globalCompositeOperation={el.globalCompositeOperation as never}
        listening={canInteract}
        draggable={activeTool === 'select' && !el.locked && perms.props}
        clipFunc={clipFunc as never}
        onClick={onSelect}
        onTap={onSelect}
        onDragEnd={(e) => onUpdate({ x: e.target.x(), y: e.target.y() })}
        onTransformEnd={() => {
          const n = groupRef.current!
          onUpdate({
            x: n.x(), y: n.y(),
            width:  Math.max(4, w * n.scaleX()),
            height: Math.max(4, h * n.scaleY()),
            rotation: n.rotation(),
          })
          n.scaleX(1); n.scaleY(1)
        }}
      >
        <KonvaImage
          ref={imgRef}
          image={displayImage}
          x={0} y={0}
          width={w}
          height={h}
          listening={canInteract}
          filters={filters}
          brightness={(el.brightness ?? 0) / 100}
          contrast={el.contrast ?? 0}
          saturation={(el.saturation ?? 0) / 50}
          hue={el.hue ?? 0}
          blurRadius={el.blur ?? 0}
          shadowEnabled={el.shadowEnabled}
          shadowColor={el.shadowColor}
          shadowBlur={el.shadowBlur}
          shadowOffsetX={el.shadowOffsetX}
          shadowOffsetY={el.shadowOffsetY}
          onClick={onSelect}
          onTap={onSelect}
        />
      </Group>
      {showTransformer && <Transformer ref={tr} {...TR_STYLE} keepRatio />}
    </>
  )
}

// ─── LineElement ──────────────────────────────────────────────────────────────
function LineElement({
  el, isSelected, onSelect, onUpdate, activeTool, perms,
}: {
  el: DesignElement
  isSelected: boolean
  onSelect: () => void
  onUpdate: (u: Partial<DesignElement>) => void
  activeTool: Tool
  perms: LayerPermissions
}) {
  const ref = useRef<Konva.Line>(null)
  const tr  = useRef<Konva.Transformer>(null)
  const canInteract = (perms.props || perms.color) && !el.locked
  const showTransformer = isSelected && perms.props && !el.locked

  useEffect(() => {
    if (showTransformer && tr.current && ref.current) {
      tr.current.nodes([ref.current])
      tr.current.getLayer()?.batchDraw()
    }
  }, [showTransformer])

  return (
    <>
      <Line
        ref={ref}
        id={el.id}
        x={el.x} y={el.y}
        points={el.points ?? [0, 0, 100, 0]}
        stroke={el.stroke ?? '#FFFFFF'}
        strokeWidth={el.strokeWidth ?? 2}
        opacity={el.opacity ?? 1}
        rotation={el.rotation ?? 0}
        lineCap="round"
        lineJoin="round"
        globalCompositeOperation={el.globalCompositeOperation as never}
        listening={canInteract}
        draggable={activeTool === 'select' && !el.locked && perms.props}
        onClick={onSelect}
        onTap={onSelect}
        onDragEnd={(e) => onUpdate({ x: e.target.x(), y: e.target.y() })}
        onTransformEnd={() => {
          const n = ref.current!
          onUpdate({ x: n.x(), y: n.y(), rotation: n.rotation() })
          n.scaleX(1); n.scaleY(1)
        }}
      />
      {showTransformer && (
        <Transformer
          ref={tr}
          {...TR_STYLE}
          enabledAnchors={['middle-left', 'middle-right']}
        />
      )}
    </>
  )
}

// ─── MaskedShape — rect · circle · text · line with universal masking ─────────
function localBox(el: DesignElement, textH: number): { x: number; y: number; w: number; h: number } {
  if (el.type === 'circle') { const r = el.radius ?? 50; return { x: -r, y: -r, w: 2 * r, h: 2 * r } }
  if (el.type === 'rect')   return { x: 0, y: 0, w: el.width ?? 120, h: el.height ?? 80 }
  if (el.type === 'line') {
    const p = el.points ?? [0, 0, 100, 0]
    const xs = p.filter((_, i) => i % 2 === 0)
    const ys = p.filter((_, i) => i % 2 === 1)
    const minX = Math.min(...xs), minY = Math.min(...ys)
    return { x: minX, y: minY, w: Math.max(1, Math.max(...xs) - minX), h: Math.max(1, Math.max(...ys) - minY) }
  }
  const h = textH || (el.fontSize ?? 28) * (el.lineHeight ?? 1.25)
  return { x: 0, y: 0, w: el.width ?? 400, h }
}

function makeClip(shape: 'circle' | 'rounded', b: { x: number; y: number; w: number; h: number }) {
  return (ctx: Konva.Context) => {
    if (shape === 'circle') {
      ctx.beginPath()
      ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, Math.max(1, b.w / 2), Math.max(1, b.h / 2), 0, 0, Math.PI * 2, false)
      ctx.closePath()
    } else {
      const r = Math.min(b.w, b.h) * 0.12
      const { x, y, w, h } = b
      ctx.beginPath()
      ctx.moveTo(x + r, y)
      ctx.arcTo(x + w, y, x + w, y + h, r)
      ctx.arcTo(x + w, y + h, x, y + h, r)
      ctx.arcTo(x, y + h, x, y, r)
      ctx.arcTo(x, y, x + w, y, r)
      ctx.closePath()
    }
  }
}

function MaskedShape({
  el, isSelected, onSelect, onUpdate, activeTool, perms,
  zoom = 1, stageRef, onEditStart, onEditEnd,
}: {
  el: DesignElement
  isSelected: boolean
  onSelect: () => void
  onUpdate: (u: Partial<DesignElement>) => void
  activeTool: Tool
  perms: LayerPermissions
  zoom?: number
  stageRef?: React.RefObject<Konva.Stage | null>
  onEditStart?: () => void
  onEditEnd?: () => void
}) {
  const groupRef = useRef<Konva.Group>(null)
  const shapeRef = useRef<Konva.Shape>(null)
  const tr = useRef<Konva.Transformer>(null)
  const maskImg = useElementImage(el.mask?.bitmap ?? undefined)
  const [textH, setTextH] = useState(0)

  const canInteract = !el.locked && (perms.props || perms.color || perms.text)
  const showTransformer = isSelected && perms.props && !el.locked

  const box = useMemo(() => localBox(el, textH), [
    el.type, el.width, el.height, el.radius, el.points, el.fontSize, el.lineHeight, textH,
  ])

  const clipActive  = !!el.maskShape && el.maskShape !== 'none'
  const paintActive = maskIsActive(el.mask)

  const hideCanvas = useMemo(
    () => (paintActive ? buildHideCanvas(maskImg, box.w, box.h, el.mask) : null),
    [paintActive, maskImg, box.w, box.h, el.mask?.bitmap, el.mask?.feather, el.mask?.density, el.mask?.invert],
  )

  // Measure rendered text height for accurate clip / mask bounds.
  useEffect(() => {
    if (el.type === 'text' && shapeRef.current) {
      const h = shapeRef.current.height()
      if (h && Math.abs(h - textH) > 0.5) setTextH(h)
    }
  })

  useEffect(() => {
    if (showTransformer && tr.current && groupRef.current) {
      tr.current.nodes([groupRef.current])
      tr.current.getLayer()?.batchDraw()
    }
  }, [showTransformer, box.w, box.h])

  // A painted mask needs the group cached so destination-out stays contained.
  useEffect(() => {
    const g = groupRef.current
    if (!g) return
    if (paintActive && hideCanvas) g.cache()
    else g.clearCache()
    g.getLayer()?.batchDraw()
  }, [
    paintActive, hideCanvas, clipActive, el.maskShape, box.w, box.h,
    el.fill, el.stroke, el.strokeWidth, el.cornerRadius,
    el.text, el.fontSize, el.fontFamily, el.fontStyle, el.align, el.lineHeight, el.letterSpacing,
  ])

  const draggable = activeTool === 'select' && !el.locked && perms.props

  function commit() {
    const g = groupRef.current!
    const sx = g.scaleX(), sy = g.scaleY()
    const u: Partial<DesignElement> = { x: g.x(), y: g.y(), rotation: g.rotation() }
    if (el.type === 'rect')        { u.width = Math.max(4, (el.width ?? 120) * sx); u.height = Math.max(4, (el.height ?? 80) * sy) }
    else if (el.type === 'circle') { u.radius = Math.max(4, (el.radius ?? 50) * Math.max(sx, sy)) }
    else if (el.type === 'text')   { u.fontSize = Math.max(8, (el.fontSize ?? 28) * sx); u.width = Math.max(60, (el.width ?? 400) * sx) }
    g.scaleX(1); g.scaleY(1)
    onUpdate(u)
  }

  function startEdit() {
    if (el.type !== 'text' || el.locked || !perms.text || !shapeRef.current || !stageRef?.current) return
    const textNode = shapeRef.current as unknown as Konva.Text
    textNode.hide()
    if (tr.current) tr.current.visible(false)
    textNode.getLayer()?.batchDraw()
    onEditStart?.()

    const stageBox = stageRef.current.container().getBoundingClientRect()
    const absPos   = textNode.getAbsolutePosition()
    const rotation = el.rotation ?? 0

    const ta = document.createElement('textarea')
    ta.value = el.text ?? ''
    ta.style.cssText = `
      position: fixed;
      top: ${stageBox.top + absPos.y}px;
      left: ${stageBox.left + absPos.x}px;
      width: ${Math.max(120, (el.width ?? 400)) * zoom}px;
      min-height: ${(el.fontSize ?? 28) * zoom * 1.4}px;
      font-size: ${(el.fontSize ?? 28) * zoom}px;
      font-family: ${el.fontFamily ?? 'Arial, sans-serif'};
      font-style: ${(el.fontStyle ?? '').includes('italic') ? 'italic' : 'normal'};
      font-weight: ${(el.fontStyle ?? '').includes('bold') ? 'bold' : 'normal'};
      text-align: ${el.align ?? 'left'};
      color: ${el.fill ?? '#FFFFFF'};
      background: rgba(0,0,0,0.01);
      border: 2px solid rgba(var(--accent-rgb),0.8);
      border-radius: 2px; outline: none; resize: none; overflow: hidden;
      line-height: ${el.lineHeight ?? 1.25};
      letter-spacing: ${el.letterSpacing ?? 0}px;
      padding: 0 2px; margin: 0; z-index: 9999;
      transform-origin: top left; transform: rotate(${rotation}deg); box-sizing: border-box;
    `
    document.body.appendChild(ta)
    ta.focus(); ta.select()
    const resize = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px' }
    ta.addEventListener('input', resize); resize()
    const finish = () => {
      const newText = ta.value.trim() || 'Text'
      textNode.show()
      if (tr.current) tr.current.visible(true)
      textNode.getLayer()?.batchDraw()
      if (document.body.contains(ta)) document.body.removeChild(ta)
      onEditEnd?.()
      onUpdate({ text: newText })
    }
    ta.addEventListener('blur', finish, { once: true })
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') ta.blur()
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ta.blur() }
      e.stopPropagation()
    })
  }

  const shadow = {
    shadowEnabled: el.shadowEnabled,
    shadowColor:   el.shadowColor,
    shadowBlur:    el.shadowBlur,
    shadowOffsetX: el.shadowOffsetX,
    shadowOffsetY: el.shadowOffsetY,
  }

  let inner: React.ReactNode = null
  if (el.type === 'rect') {
    inner = (
      <Rect ref={shapeRef as React.Ref<Konva.Rect>} x={0} y={0}
        width={el.width ?? 120} height={el.height ?? 80}
        fill={el.fill ?? '#3B5BDB'} stroke={el.stroke ?? 'transparent'} strokeWidth={el.strokeWidth ?? 0}
        cornerRadius={el.cornerRadius ?? 0} {...shadow} />
    )
  } else if (el.type === 'circle') {
    inner = (
      <Circle ref={shapeRef as React.Ref<Konva.Circle>} x={0} y={0} radius={el.radius ?? 50}
        fill={el.fill ?? '#3B5BDB'} stroke={el.stroke ?? 'transparent'} strokeWidth={el.strokeWidth ?? 0} {...shadow} />
    )
  } else if (el.type === 'line') {
    inner = (
      <Line ref={shapeRef as React.Ref<Konva.Line>} x={0} y={0} points={el.points ?? [0, 0, 100, 0]}
        stroke={el.stroke ?? '#FFFFFF'} strokeWidth={el.strokeWidth ?? 2} lineCap="round" lineJoin="round" {...shadow} />
    )
  } else {
    inner = (
      <Text ref={shapeRef as React.Ref<Konva.Text>} x={0} y={0}
        width={el.width ?? 400} text={el.text ?? 'Text'}
        fontSize={el.fontSize ?? 28} fontFamily={el.fontFamily ?? 'Arial, sans-serif'} fontStyle={el.fontStyle ?? 'normal'}
        fill={el.fill ?? '#FFFFFF'} align={el.align ?? 'left'} lineHeight={el.lineHeight ?? 1.25} letterSpacing={el.letterSpacing ?? 0}
        {...shadow} />
    )
  }

  const trAnchors =
    el.type === 'line' ? { enabledAnchors: ['middle-left', 'middle-right'] }
    : el.type === 'text' ? { enabledAnchors: ['middle-left', 'middle-right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'] }
    : {}

  return (
    <>
      <Group
        ref={groupRef} id={el.id}
        x={el.x} y={el.y}
        rotation={el.rotation ?? 0}
        opacity={el.opacity ?? 1}
        globalCompositeOperation={el.globalCompositeOperation as never}
        listening={canInteract}
        draggable={draggable}
        clipFunc={(clipActive ? makeClip(el.maskShape as 'circle' | 'rounded', box) : undefined) as never}
        onClick={onSelect} onTap={onSelect}
        onDblClick={el.type === 'text' && !el.locked && perms.text ? startEdit : undefined}
        onDblTap={el.type === 'text' && !el.locked && perms.text ? startEdit : undefined}
        onDragEnd={(e) => onUpdate({ x: e.target.x(), y: e.target.y() })}
        onTransformEnd={commit}
      >
        {inner}
        {paintActive && hideCanvas && (
          <KonvaImage image={hideCanvas} x={box.x} y={box.y} width={box.w} height={box.h}
            globalCompositeOperation="destination-out" listening={false} />
        )}
      </Group>
      {showTransformer && <Transformer ref={tr} {...TR_STYLE} {...trAnchors} />}
    </>
  )
}

// ─── Main Canvas ──────────────────────────────────────────────────────────────

export function DesignCanvas({
  width, height, zoom, activeTool, elements, selectedId,
  onSelect, onChange, onExportReady, bgColor = '#1A1A28',
  editableLayers, isEditor = false, onContextMenu,
}: DesignCanvasProps) {

  function getPerms(id: string): LayerPermissions {
    if (!isEditor) return ALL_PERMS
    const p = editableLayers?.[id]
    return p ?? NO_PERMS
  }
  const stageRef    = useRef<Konva.Stage>(null)
  const isDrawing   = useRef(false)
  const drawStart   = useRef<{ x: number; y: number } | null>(null)
  const drawingId   = useRef<string | null>(null)
  const [isEditing, setIsEditing] = useState(false)

  // Konva renders text to a <canvas>, which uses a fallback glyph if a custom
  // @font-face isn't downloaded yet. Preload the brand fonts and redraw the
  // stage once they're ready so headlines render in the chosen font.
  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return
    let cancelled = false
    Promise.all([
      document.fonts.load('400 16px Alakhbar'),
      document.fonts.load('700 16px Alakhbar'),
      document.fonts.load('900 16px Alakhbar'),
      document.fonts.load('400 16px AlJazeeraArabic'),
      document.fonts.load('700 16px AlJazeeraArabic'),
    ]).then(() => {
      if (!cancelled) stageRef.current?.getLayers().forEach((l) => l.batchDraw())
    }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  // Register export function with parent
  useEffect(() => {
    onExportReady((pixelRatio, mimeType) => {
      if (!stageRef.current) return ''
      const stage = stageRef.current
      const ox = stage.scaleX(), oy = stage.scaleY()
      const ow = stage.width(),  oh = stage.height()
      stage.scaleX(1); stage.scaleY(1)
      stage.width(width); stage.height(height)
      const url = stage.toDataURL({ mimeType, pixelRatio })
      stage.scaleX(ox); stage.scaleY(oy)
      stage.width(ow);  stage.height(oh)
      return url
    })
  }, [onExportReady, width, height])

  function updateElement(id: string, updates: Partial<DesignElement>) {
    onChange(elements.map((el) => el.id === id ? { ...el, ...updates } : el))
  }

  // ── Draw-by-drag ────────────────────────────────────────────────────────────
  function handleMouseDown(e: Konva.KonvaEventObject<MouseEvent>) {
    if (isEditor || activeTool === 'select' || activeTool === 'image') {
      if (e.target === e.target.getStage()) onSelect(null)
      return
    }
    if (isEditing) return
    if (e.target !== e.target.getStage()) return

    const pos = stageRef.current!.getRelativePointerPosition()!

    if (activeTool === 'text') {
      const id = `text-${Date.now()}`
      const newEl: DesignElement = {
        id, type: 'text',
        x: pos.x, y: pos.y,
        width: 400,
        text: 'Double-click to edit',
        fontSize: 32,
        fontFamily: 'Arial, sans-serif',
        fill: '#FFFFFF',
        opacity: 1,
        draggable: true,
      }
      onChange([...elements, newEl])
      onSelect(id)
      return
    }

    const id = `${activeTool}-${Date.now()}`
    drawingId.current = id
    isDrawing.current = true
    drawStart.current = pos

    let newEl: DesignElement
    if (activeTool === 'line') {
      newEl = {
        id, type: 'line',
        x: 0, y: 0,
        points: [pos.x, pos.y, pos.x, pos.y],
        stroke: '#FFFFFF', strokeWidth: 2,
        opacity: 1, draggable: true,
      }
    } else if (activeTool === 'circle') {
      newEl = {
        id, type: 'circle',
        x: pos.x, y: pos.y,
        radius: 1,
        fill: '#3B5BDB', stroke: 'transparent', strokeWidth: 0,
        opacity: 1, draggable: true,
      }
    } else {
      newEl = {
        id, type: 'rect',
        x: pos.x, y: pos.y,
        width: 1, height: 1,
        fill: '#3B5BDB', stroke: 'transparent', strokeWidth: 0,
        cornerRadius: 0, opacity: 1, draggable: true,
      }
    }
    onChange([...elements, newEl])
  }

  function handleMouseMove(e: Konva.KonvaEventObject<MouseEvent>) {
    if (!isDrawing.current || !drawStart.current || !drawingId.current) return
    const pos = stageRef.current!.getRelativePointerPosition()!
    const dx = pos.x - drawStart.current.x
    const dy = pos.y - drawStart.current.y
    const id  = drawingId.current
    const el  = elements.find((e) => e.id === id)
    if (!el) return

    let updates: Partial<DesignElement> = {}
    if (el.type === 'rect') {
      updates = {
        x: dx < 0 ? pos.x : drawStart.current.x,
        y: dy < 0 ? pos.y : drawStart.current.y,
        width:  Math.max(1, Math.abs(dx)),
        height: Math.max(1, Math.abs(dy)),
      }
    } else if (el.type === 'circle') {
      const r = Math.sqrt(dx * dx + dy * dy) / 2
      updates = {
        x: drawStart.current.x + dx / 2,
        y: drawStart.current.y + dy / 2,
        radius: Math.max(1, r),
      }
    } else if (el.type === 'line') {
      updates = { points: [drawStart.current.x, drawStart.current.y, pos.x, pos.y] }
    }
    onChange(elements.map((e) => e.id === id ? { ...e, ...updates } : e))
  }

  function handleMouseUp() {
    if (!isDrawing.current) return
    const id = drawingId.current
    if (id) {
      const el = elements.find((e) => e.id === id)
      let tooSmall = false
      if (el) {
        if (el.type === 'rect')   tooSmall = (el.width ?? 0) < 5 && (el.height ?? 0) < 5
        if (el.type === 'circle') tooSmall = (el.radius ?? 0) < 5
      }
      if (tooSmall) onChange(elements.filter((e) => e.id !== id))
      else onSelect(id)
    }
    isDrawing.current = false
    drawStart.current = null
    drawingId.current = null
  }

  const cursorMap: Record<Tool, string> = {
    select: 'default',
    text:   'text',
    image:  'default',
    rect:   'crosshair',
    circle: 'crosshair',
    line:   'crosshair',
  }

  const visible = elements.filter((el) => el.visible !== false)

  function handleContainerContextMenu(e: React.MouseEvent<HTMLDivElement>) {
    e.preventDefault()
    if (!stageRef.current) return
    const stage    = stageRef.current
    const stageBox = stage.container().getBoundingClientRect()
    const px = e.clientX - stageBox.left
    const py = e.clientY - stageBox.top
    // Outside the canvas area — just suppress the browser menu
    if (px < 0 || py < 0 || px > stage.width() || py > stage.height()) return
    const shape = stage.getIntersection({ x: px, y: py })
    if (!shape) {
      onContextMenu?.(e.clientX, e.clientY, null)
      return
    }
    let node: Konva.Node | null = shape
    while (node && !node.id()) node = node.getParent() as Konva.Node | null
    const elementId = node?.id() ?? null
    onContextMenu?.(e.clientX, e.clientY, elementId)
  }

  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-auto bg-[var(--bg-1)]"
      onContextMenu={handleContainerContextMenu}
    >
      {/* Dot-grid background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(var(--fg-rgb),0.05) 1px, transparent 1px)',
          backgroundSize: `${22 * zoom}px ${22 * zoom}px`,
        }}
      />

      <div
        className="relative"
        style={{ boxShadow: '0 0 0 1px #1e1e2e, 0 32px 96px rgba(0,0,0,0.85)' }}
      >
        <Stage
          ref={stageRef}
          width={width  * zoom}
          height={height * zoom}
          scaleX={zoom}
          scaleY={zoom}
          style={{ display: 'block', cursor: cursorMap[activeTool] }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
        >
          <Layer>
            {/* Canvas background — listening={false} so clicks pass through to the stage */}
            <Rect x={0} y={0} width={width} height={height} fill={bgColor} listening={false} />

            {visible.map((el) => {
              const shared = {
                el,
                isSelected: selectedId === el.id,
                onSelect: () => onSelect(el.id),
                onUpdate: (u: Partial<DesignElement>) => updateElement(el.id, u),
                activeTool,
                perms: getPerms(el.id),
              }
              if (el.type === 'image') return <ImageElement key={el.id} {...shared} />
              return (
                <MaskedShape
                  key={el.id}
                  {...shared}
                  zoom={zoom}
                  stageRef={stageRef}
                  onEditStart={() => setIsEditing(true)}
                  onEditEnd={()   => setIsEditing(false)}
                />
              )
            })}
          </Layer>
        </Stage>
      </div>
    </div>
  )
}
