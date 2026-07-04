'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Brush, Eraser, Sparkles, Square, Circle as CircleIcon,
  FlipHorizontal2, Eye, SquareDashed, X, Check, Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import type { MaskData } from '../DesignCanvas'
import { maskDimsFor } from './maskUtils'

type Tool = 'brush' | 'eraser' | 'gradient' | 'shape'
type GradientKind = 'linear' | 'radial'
type ShapeKind = 'rect' | 'ellipse'

interface Props {
  open:    boolean
  src?:    string
  mask?:   MaskData
  onClose: () => void
  onApply: (mask: MaskData) => void
}

const FIT_W = 820
const FIT_H = 540

export function MaskEditorModal({ open, src, mask, onClose, onApply }: Props) {
  const { t } = useTranslation()

  const previewRef = useRef<HTMLCanvasElement>(null)
  const maskRef    = useRef<HTMLCanvasElement | null>(null)  // committed hide-map (mw×mh)
  const imgRef     = useRef<HTMLImageElement | null>(null)
  const dims       = useRef<{ mw: number; mh: number; pw: number; ph: number; scale: number }>({ mw: 0, mh: 0, pw: 0, ph: 0, scale: 1 })

  const drawing    = useRef(false)
  const lastPt     = useRef<{ x: number; y: number } | null>(null)
  const dragStart  = useRef<{ x: number; y: number } | null>(null)

  const [ready,      setReady]      = useState(false)
  const [tool,       setTool]       = useState<Tool>('brush')
  const [size,       setSize]       = useState(64)     // preview px
  const [hardness,   setHardness]   = useState(60)     // 0..100
  const [opacity,    setOpacity]    = useState(100)    // 0..100
  const [gradKind,   setGradKind]   = useState<GradientKind>('linear')
  const [shapeKind,  setShapeKind]  = useState<ShapeKind>('rect')
  const [showMask,   setShowMask]   = useState(false)  // rubylith / grayscale view
  const [invert,     setInvert]     = useState(false)

  // ── Setup: load image, init mask canvas from existing bitmap ───────────────
  useEffect(() => {
    if (!open || !src) return
    setReady(false)
    setInvert(mask?.invert ?? false)
    const img = new window.Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      imgRef.current = img
      const iw = img.naturalWidth, ih = img.naturalHeight
      const { w: mw, h: mh } = maskDimsFor(iw, ih)
      const fit = Math.min(FIT_W / mw, FIT_H / mh, 1)
      const pw = Math.round(mw * fit), ph = Math.round(mh * fit)
      dims.current = { mw, mh, pw, ph, scale: mw / pw }

      const mc = document.createElement('canvas')
      mc.width = mw; mc.height = mh
      const mctx = mc.getContext('2d')!
      if (mask?.bitmap) {
        const mImg = new window.Image()
        mImg.onload = () => { mctx.drawImage(mImg, 0, 0, mw, mh); maskRef.current = mc; setReady(true); render() }
        mImg.onerror = () => { maskRef.current = mc; setReady(true); render() }
        mImg.src = mask.bitmap
      } else {
        maskRef.current = mc          // empty = fully visible
        setReady(true)
      }
    }
    img.src = src
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, src])

  useEffect(() => { if (ready) render() /* eslint-disable-next-line */ }, [ready, showMask, invert])

  // ── Rendering ──────────────────────────────────────────────────────────────
  const render = useCallback((pending?: (mctx: CanvasRenderingContext2D) => void) => {
    const pv = previewRef.current, img = imgRef.current, base = maskRef.current
    if (!pv || !img || !base) return
    const { mw, mh, pw, ph } = dims.current
    pv.width = pw; pv.height = ph
    const ctx = pv.getContext('2d')!

    // Effective hide-map = committed mask (+ any live pending op that replaces it)
    const eff = document.createElement('canvas')
    eff.width = mw; eff.height = mh
    const ectx = eff.getContext('2d')!
    if (pending) pending(ectx)              // gradient/shape preview replaces mask
    else ectx.drawImage(base, 0, 0)

    let hide = eff
    if (invert) {
      const inv = document.createElement('canvas')
      inv.width = mw; inv.height = mh
      const ictx = inv.getContext('2d')!
      ictx.fillStyle = '#000'; ictx.fillRect(0, 0, mw, mh)
      ictx.globalCompositeOperation = 'destination-out'
      ictx.drawImage(eff, 0, 0)
      hide = inv
    }

    ctx.clearRect(0, 0, pw, ph)
    if (showMask) {
      // Grayscale mask view: white = visible, black = hidden
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, pw, ph)
      ctx.drawImage(hide, 0, 0, pw, ph)
    } else {
      drawCheckerboard(ctx, pw, ph)
      ctx.drawImage(img, 0, 0, pw, ph)
      ctx.globalCompositeOperation = 'destination-out'
      ctx.drawImage(hide, 0, 0, pw, ph)
      ctx.globalCompositeOperation = 'source-over'
    }
  }, [invert, showMask])

  // ── Pointer helpers ──────────────────────────────────────────────────────────
  function toMask(e: React.PointerEvent) {
    const r = previewRef.current!.getBoundingClientRect()
    const { mw, ph, pw } = dims.current
    const sx = mw / pw, sy = dims.current.mh / ph
    return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy }
  }

  function stamp(mctx: CanvasRenderingContext2D, x: number, y: number) {
    const r = (size / 2) * dims.current.scale
    const inner = Math.max(0, Math.min(0.98, hardness / 100))
    const a = opacity / 100
    const g = mctx.createRadialGradient(x, y, r * inner, x, y, Math.max(r, 0.5))
    g.addColorStop(0, `rgba(0,0,0,${a})`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    mctx.fillStyle = g
    mctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over'
    mctx.beginPath(); mctx.arc(x, y, Math.max(r, 0.5), 0, Math.PI * 2); mctx.fill()
    mctx.globalCompositeOperation = 'source-over'
  }

  function strokeTo(x: number, y: number) {
    const mctx = maskRef.current!.getContext('2d')!
    const last = lastPt.current
    if (!last) { stamp(mctx, x, y) }
    else {
      const dist = Math.hypot(x - last.x, y - last.y)
      const step = Math.max(1, ((size / 2) * dims.current.scale) * 0.25)
      const n = Math.max(1, Math.ceil(dist / step))
      for (let i = 1; i <= n; i++) stamp(mctx, last.x + (x - last.x) * (i / n), last.y + (y - last.y) * (i / n))
    }
    lastPt.current = { x, y }
    render()
  }

  // Build a gradient/shape draw fn (replaces the whole mask)
  function buildGradient(a: { x: number; y: number }, b: { x: number; y: number }) {
    const { mw, mh } = dims.current
    return (ectx: CanvasRenderingContext2D) => {
      ectx.clearRect(0, 0, mw, mh)
      let g: CanvasGradient
      if (gradKind === 'radial') {
        const rad = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y))
        g = ectx.createRadialGradient(a.x, a.y, 0, a.x, a.y, rad)
      } else {
        g = ectx.createLinearGradient(a.x, a.y, b.x, b.y)
      }
      g.addColorStop(0, 'rgba(0,0,0,0)')   // visible at start
      g.addColorStop(1, 'rgba(0,0,0,1)')   // hidden at end
      ectx.fillStyle = g
      ectx.fillRect(0, 0, mw, mh)
    }
  }

  function buildShape(a: { x: number; y: number }, b: { x: number; y: number }) {
    const { mw, mh } = dims.current
    return (ectx: CanvasRenderingContext2D) => {
      ectx.clearRect(0, 0, mw, mh)
      ectx.fillStyle = '#000'; ectx.fillRect(0, 0, mw, mh)   // hide all
      ectx.globalCompositeOperation = 'destination-out'       // reveal inside shape
      const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y)
      const w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y)
      ectx.beginPath()
      if (shapeKind === 'ellipse') ectx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
      else ectx.rect(x, y, w, h)
      ectx.fill()
      ectx.globalCompositeOperation = 'source-over'
    }
  }

  // ── Pointer events ───────────────────────────────────────────────────────────
  function onPointerDown(e: React.PointerEvent) {
    if (!ready) return
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* synthetic / inactive pointer */ }
    drawing.current = true
    const p = toMask(e)
    if (tool === 'brush' || tool === 'eraser') { lastPt.current = null; strokeTo(p.x, p.y) }
    else { dragStart.current = p }
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drawing.current) return
    const p = toMask(e)
    if (tool === 'brush' || tool === 'eraser') strokeTo(p.x, p.y)
    else if (dragStart.current) {
      render(tool === 'gradient' ? buildGradient(dragStart.current, p) : buildShape(dragStart.current, p))
    }
  }
  function onPointerUp(e: React.PointerEvent) {
    if (!drawing.current) return
    drawing.current = false
    const p = toMask(e)
    if ((tool === 'gradient' || tool === 'shape') && dragStart.current) {
      const fn = tool === 'gradient' ? buildGradient(dragStart.current, p) : buildShape(dragStart.current, p)
      fn(maskRef.current!.getContext('2d')!)   // commit
      render()
    }
    lastPt.current = null
    dragStart.current = null
  }

  // ── Mask-wide ops ─────────────────────────────────────────────────────────────
  function fillAll(hidden: boolean) {
    const mc = maskRef.current!; const mctx = mc.getContext('2d')!
    mctx.clearRect(0, 0, mc.width, mc.height)
    if (hidden) { mctx.fillStyle = '#000'; mctx.fillRect(0, 0, mc.width, mc.height) }
    render()
  }

  function handleApply() {
    const mc = maskRef.current
    if (!mc) return
    const { mw, mh } = dims.current
    // Detect whether anything is actually painted (any non-transparent pixel)
    const data = mc.getContext('2d')!.getImageData(0, 0, mw, mh).data
    let painted = false
    for (let i = 3; i < data.length; i += 4) { if (data[i] !== 0) { painted = true; break } }
    onApply({
      ...mask,
      bitmap: painted ? mc.toDataURL('image/png') : null,
      mw, mh,
      invert,
    })
    onClose()
  }

  if (!open) return null

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-[140] bg-[var(--overlay-bg)] backdrop-blur-md flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ scale: 0.97, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.97, y: 12 }}
          className="w-full max-w-5xl rounded-2xl overflow-hidden shadow-2xl flex flex-col"
          style={{ background: 'var(--bg-1)', border: '1px solid var(--border-default)', maxHeight: '92vh' }}
        >
          {/* Header */}
          <div className="flex items-center gap-2.5 px-4 py-3 shrink-0" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'rgba(var(--accent-rgb),0.12)' }}>
              <SquareDashed className="h-4 w-4 text-[var(--accent)]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-[var(--text-primary)]">{t('mask_title')}</p>
              <p className="text-[11px] text-[var(--text-muted)]">{t('mask_hint')}</p>
            </div>
            <button onClick={onClose} className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)] transition-colors">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-1 min-h-0">
            {/* Tools sidebar */}
            <div className="w-[208px] shrink-0 p-3 space-y-3 overflow-y-auto scroll-thin" style={{ borderRight: '1px solid var(--border-subtle)' }}>
              {/* Tool picker */}
              <div className="grid grid-cols-4 gap-1.5">
                {([
                  { id: 'brush',    icon: Brush,    label: t('mask_brush') },
                  { id: 'eraser',   icon: Eraser,   label: t('mask_eraser') },
                  { id: 'gradient', icon: Sparkles, label: t('mask_gradient') },
                  { id: 'shape',    icon: Square,   label: t('mask_shape') },
                ] as const).map(({ id, icon: Icon, label }) => (
                  <button
                    key={id} onClick={() => setTool(id)} title={label}
                    className={cn('h-10 rounded-lg flex items-center justify-center transition-colors border')}
                    style={{
                      background: tool === id ? 'var(--accent)' : 'var(--bg-3)',
                      color: tool === id ? '#040408' : 'var(--text-secondary)',
                      borderColor: tool === id ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>

              {/* Brush/eraser controls */}
              {(tool === 'brush' || tool === 'eraser') && (
                <div className="space-y-2.5 pt-1">
                  <SliderRow label={t('mask_size')}     value={size}     min={4} max={240} unit="px" onChange={setSize} />
                  <SliderRow label={t('mask_hardness')} value={hardness} min={0} max={100} unit="%"  onChange={setHardness} />
                  <SliderRow label={t('mask_opacity')}  value={opacity}  min={5} max={100} unit="%"  onChange={setOpacity} />
                </div>
              )}

              {/* Gradient controls */}
              {tool === 'gradient' && (
                <Segmented
                  value={gradKind} onChange={(v) => setGradKind(v as GradientKind)}
                  options={[{ value: 'linear', label: t('mask_linear') }, { value: 'radial', label: t('mask_radial') }]}
                />
              )}

              {/* Shape controls */}
              {tool === 'shape' && (
                <Segmented
                  value={shapeKind} onChange={(v) => setShapeKind(v as ShapeKind)}
                  options={[{ value: 'rect', label: t('mask_rect') }, { value: 'ellipse', label: t('mask_ellipse') }]}
                />
              )}

              <div className="h-px -mx-3" style={{ background: 'var(--border-subtle)' }} />

              {/* Mask-wide actions */}
              <div className="space-y-1.5">
                <ActionRow icon={FlipHorizontal2} label={t('mask_invert')} active={invert} onClick={() => setInvert((v) => !v)} />
                <ActionRow icon={showMask ? Eye : Eye} label={t('mask_view_mask')} active={showMask} onClick={() => setShowMask((v) => !v)} />
                <ActionRow icon={Eye}    label={t('mask_clear')} onClick={() => fillAll(false)} />
                <ActionRow icon={Trash2} label={t('mask_fill')}  onClick={() => fillAll(true)} />
              </div>
            </div>

            {/* Canvas stage */}
            <div className="flex-1 min-w-0 flex items-center justify-center p-5" style={{ background: 'var(--bg-0)' }}>
              <canvas
                ref={previewRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerLeave={onPointerUp}
                className="rounded-lg shadow-xl touch-none"
                style={{ cursor: tool === 'brush' || tool === 'eraser' ? 'crosshair' : 'cell', maxWidth: '100%', maxHeight: '100%', border: '1px solid var(--border-default)' }}
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 px-4 py-3 shrink-0" style={{ borderTop: '1px solid var(--border-subtle)' }}>
            <button onClick={onClose} className="h-9 px-4 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors" style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}>
              {t('mask_cancel')}
            </button>
            <button onClick={handleApply} className="h-9 px-4 rounded-lg text-xs font-semibold text-[#040408] flex items-center gap-1.5 hover:opacity-90 transition-opacity" style={{ background: 'var(--accent)' }}>
              <Check className="h-3.5 w-3.5" />
              {t('mask_apply')}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

/* ─── Bits ─────────────────────────────────────────────────────────────────── */
function SliderRow({ label, value, min, max, unit, onChange }: {
  label: string; value: number; min: number; max: number; unit?: string; onChange: (v: number) => void
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{label}</span>
        <span className="text-[10px] text-[var(--text-secondary)] tabular-nums font-mono">{Math.round(value)}{unit}</span>
      </div>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1 rounded-full appearance-none cursor-pointer" style={{ accentColor: 'var(--accent)', background: 'var(--bg-4)' }} />
    </div>
  )
}

function Segmented({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <div className="flex gap-1 p-0.5 rounded-lg" style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}>
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)}
          className={cn('flex-1 h-7 rounded-md text-[10px] font-medium transition-colors')}
          style={{ background: value === o.value ? 'var(--accent)' : 'transparent', color: value === o.value ? '#040408' : 'var(--text-muted)' }}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function ActionRow({ icon: Icon, label, active, onClick }: { icon: React.ComponentType<{ className?: string }>; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="w-full h-8 px-2.5 rounded-lg flex items-center gap-2 text-xs transition-colors"
      style={{
        background: active ? 'rgba(var(--accent-rgb),0.1)' : 'var(--bg-3)',
        color: active ? 'var(--accent)' : 'var(--text-secondary)',
        border: `1px solid ${active ? 'rgba(var(--accent-rgb),0.3)' : 'var(--border-subtle)'}`,
      }}>
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  )
}

/* Checkerboard so transparent (hidden) areas read clearly. */
function drawCheckerboard(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const s = 10
  for (let y = 0; y < h; y += s) {
    for (let x = 0; x < w; x += s) {
      ctx.fillStyle = ((x / s + y / s) % 2 === 0) ? '#2a2a33' : '#1e1e26'
      ctx.fillRect(x, y, s, s)
    }
  }
}
