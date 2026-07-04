'use client'

/**
 * FloatingDock — a futuristic, glassy command rail for the design editor.
 *
 * A vertical strip of floating buttons sits on the RIGHT edge of the canvas
 * (RTL-friendly). Activating a button reveals a single floating glass panel that
 * slides out to the LEFT with everything related to that tool. Only one panel is
 * open at a time; clicking the active button (or its ✕) collapses it.
 *
 * Panels: Tools · Properties · Layers · Canvas.
 */
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Shapes, SlidersHorizontal, Layers, Frame, X,
  MousePointer2, Type, ImageIcon, Square, Circle, Minus, Copy, Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import { LayersPanel } from './LayersPanel'
import type { Tool } from './ToolPanel'
import type { DesignElement } from './DesignCanvas'

const PropertyPanel = dynamic(
  () => import('./PropertyPanel').then((m) => m.PropertyPanel),
  { ssr: false },
)

type PanelId = 'tools' | 'properties' | 'layers' | 'canvas'

interface FloatingDockProps {
  // tools
  activeTool:   Tool
  onToolChange: (t: Tool) => void
  hasSelection: boolean
  onDelete?:    () => void
  onDuplicate?: () => void
  // properties
  selected:       DesignElement | null
  onChange:       (u: Partial<DesignElement>) => void
  onReplaceImage: () => void
  onEditMask:     () => void
  // layers
  elements:         DesignElement[]
  selectedId:       string | null
  onSelect:         (id: string | null) => void
  onElementsChange: (els: DesignElement[]) => void
  // canvas
  bgColor:      string
  onBgColor:    (c: string) => void
  canvasW:      number
  canvasH:      number
  onCanvasSize: (w: number, h: number) => void
  presets:      Record<string, { w: number; h: number; label: string }>
}

// ─── shared glass surface ─────────────────────────────────────────────────────
const GLASS: React.CSSProperties = {
  background: 'color-mix(in srgb, var(--bg-2) 82%, transparent)',
  backdropFilter: 'blur(22px) saturate(1.5)',
  WebkitBackdropFilter: 'blur(22px) saturate(1.5)',
  border: '1px solid color-mix(in srgb, var(--fg-rgb, 255 255 255) 10%, transparent)',
}

export function FloatingDock(props: FloatingDockProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState<PanelId | null>(null)

  // Reveal Properties the first time something gets selected (if idle).
  useEffect(() => {
    if (props.selectedId && open === null) setOpen('properties')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.selectedId])

  const BUTTONS: Array<{ id: PanelId; icon: React.ComponentType<{ className?: string }>; label: string }> = [
    { id: 'tools',      icon: Shapes,           label: t('ed_tools')      || 'Tools' },
    { id: 'properties', icon: SlidersHorizontal, label: t('ed_properties') || 'Properties' },
    { id: 'layers',     icon: Layers,           label: t('ed_layers_tab') || 'Layers' },
    { id: 'canvas',     icon: Frame,            label: t('ed_canvas')     || 'Canvas' },
  ]

  const titleFor: Record<PanelId, string> = {
    tools:      t('ed_tools')      || 'Tools',
    properties: t('ed_properties') || 'Properties',
    layers:     t('ed_layers_tab') || 'Layers',
    canvas:     t('ed_canvas')     || 'Canvas',
  }

  return (
    <div className="absolute inset-y-0 right-3 z-40 flex items-center pointer-events-none">
      {/* ── floating glass panel (opens to the LEFT of the rail) ── */}
      <AnimatePresence>
        {open && (
          <motion.div
            key={open}
            initial={{ opacity: 0, x: 14, scale: 0.97 }}
            animate={{ opacity: 1, x: 0,  scale: 1 }}
            exit={{ opacity: 0, x: 14, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
            className="pointer-events-auto absolute right-[64px] rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            style={{
              ...GLASS,
              width: open === 'tools' ? 256 : 300,
              maxHeight: 'calc(100vh - 130px)',
              boxShadow: '0 24px 70px rgba(0,0,0,0.55), 0 0 0 1px rgba(var(--fg-rgb),0.03)',
            }}
          >
            {/* header */}
            <div className="flex items-center gap-2 px-4 h-11 shrink-0 border-b border-[var(--border-subtle)]">
              <span className="text-[12px] font-bold tracking-wide text-[var(--text-primary)] flex-1">
                {titleFor[open]}
              </span>
              <button
                onClick={() => setOpen(null)}
                className="h-6 w-6 grid place-items-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)] transition-colors"
                title={t('es_close') || 'Close'}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* body */}
            <div className="flex-1 overflow-y-auto min-h-0">
              {open === 'tools' && (
                <ToolsPanel
                  activeTool={props.activeTool}
                  onToolChange={props.onToolChange}
                  hasSelection={props.hasSelection}
                  onDelete={props.onDelete}
                  onDuplicate={props.onDuplicate}
                />
              )}
              {open === 'properties' && (
                <PropertyPanel
                  selected={props.selected}
                  onChange={props.onChange}
                  onReplaceImage={props.onReplaceImage}
                  onEditMask={props.onEditMask}
                />
              )}
              {open === 'layers' && (
                <LayersPanel
                  elements={props.elements}
                  selectedId={props.selectedId}
                  onSelect={props.onSelect}
                  onChange={props.onElementsChange}
                />
              )}
              {open === 'canvas' && (
                <CanvasPanel
                  bgColor={props.bgColor}
                  onBgColor={props.onBgColor}
                  canvasW={props.canvasW}
                  canvasH={props.canvasH}
                  onCanvasSize={props.onCanvasSize}
                  presets={props.presets}
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── vertical button rail ── */}
      <motion.div
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
        className="pointer-events-auto relative flex flex-col items-center gap-1.5 p-1.5 rounded-[20px]"
        style={{ ...GLASS, boxShadow: '0 16px 50px rgba(0,0,0,0.5)' }}
      >
        {BUTTONS.map(({ id, icon: Icon, label }) => {
          const active = open === id
          return (
            <div key={id} className="relative group">
              <button
                onClick={() => setOpen(active ? null : id)}
                title={label}
                aria-label={label}
                aria-pressed={active}
                className={cn(
                  'h-11 w-11 grid place-items-center rounded-2xl transition-all duration-200',
                  active
                    ? 'text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)]',
                )}
                style={active ? {
                  background: 'linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 70%, #000))',
                  boxShadow: '0 0 0 1px color-mix(in srgb, var(--accent) 60%, transparent), 0 6px 22px rgba(var(--accent-rgb),0.45)',
                } : undefined}
              >
                <Icon className="h-[18px] w-[18px]" />
              </button>

              {/* active rail indicator */}
              {active && (
                <motion.span
                  layoutId="dock-active"
                  className="absolute -right-[7px] top-1/2 -translate-y-1/2 w-1 h-6 rounded-full"
                  style={{ background: 'var(--accent)', boxShadow: '0 0 10px rgba(var(--accent-rgb),0.8)' }}
                />
              )}

              {/* hover label (to the left) */}
              {!active && (
                <span
                  className="pointer-events-none absolute right-[calc(100%+10px)] top-1/2 -translate-y-1/2 whitespace-nowrap
                             px-2.5 py-1 rounded-lg text-[11px] font-medium text-[var(--text-primary)]
                             opacity-0 group-hover:opacity-100 transition-opacity duration-100 shadow-xl"
                  style={GLASS}
                >
                  {label}
                </span>
              )}
            </div>
          )
        })}
      </motion.div>
    </div>
  )
}

// ─── Tools panel content ──────────────────────────────────────────────────────
function ToolsPanel({
  activeTool, onToolChange, hasSelection, onDelete, onDuplicate,
}: {
  activeTool: Tool
  onToolChange: (t: Tool) => void
  hasSelection: boolean
  onDelete?: () => void
  onDuplicate?: () => void
}) {
  const { t } = useTranslation()
  const TOOLS: Array<{ id: Tool; icon: React.ComponentType<{ className?: string }>; label: string; sc: string }> = [
    { id: 'select', icon: MousePointer2, label: t('ed_tool_select'),  sc: 'V' },
    { id: 'text',   icon: Type,          label: t('ed_tool_text'),    sc: 'T' },
    { id: 'rect',   icon: Square,        label: t('ed_tool_rect'),    sc: 'R' },
    { id: 'circle', icon: Circle,        label: t('ed_tool_ellipse'), sc: 'C' },
    { id: 'line',   icon: Minus,         label: t('ed_tool_line'),    sc: 'L' },
    { id: 'image',  icon: ImageIcon,     label: t('ed_tool_image'),   sc: 'I' },
  ]
  return (
    <div className="p-3 space-y-3">
      <div className="grid grid-cols-3 gap-1.5">
        {TOOLS.map(({ id, icon: Icon, label, sc }) => {
          const active = activeTool === id
          return (
            <button
              key={id}
              onClick={() => onToolChange(id)}
              title={`${label} · ${sc}`}
              className={cn(
                'flex flex-col items-center justify-center gap-1 h-16 rounded-2xl border transition-all',
                active
                  ? 'border-[var(--accent)]/40 text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-active)]',
              )}
              style={active ? { background: 'var(--accent-dim)' } : { background: 'var(--bg-3)' }}
            >
              <Icon className="h-[18px] w-[18px]" />
              <span className="text-[10px] font-medium leading-none">{label}</span>
            </button>
          )
        })}
      </div>

      {hasSelection && (onDuplicate || onDelete) && (
        <div className="pt-1 grid grid-cols-2 gap-1.5">
          {onDuplicate && (
            <button
              onClick={onDuplicate}
              className="flex items-center justify-center gap-1.5 h-9 rounded-xl text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}
            >
              <Copy className="h-3.5 w-3.5" />
              {t('ed_duplicate')}
            </button>
          )}
          {onDelete && (
            <button
              onClick={onDelete}
              className="flex items-center justify-center gap-1.5 h-9 rounded-xl text-xs text-[var(--text-secondary)] hover:text-red-400 hover:!border-red-500/30 transition-colors"
              style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('delete')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Canvas panel content ─────────────────────────────────────────────────────
function CanvasPanel({
  bgColor, onBgColor, canvasW, canvasH, onCanvasSize, presets,
}: {
  bgColor: string
  onBgColor: (c: string) => void
  canvasW: number
  canvasH: number
  onCanvasSize: (w: number, h: number) => void
  presets: Record<string, { w: number; h: number; label: string }>
}) {
  const { t } = useTranslation()
  return (
    <div className="p-3 space-y-4">
      {/* Background colour */}
      <div className="space-y-2">
        <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{t('ed_background')}</p>
        <div className="flex items-center gap-2">
          <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-[rgba(var(--fg-rgb),0.12)] shrink-0">
            <div className="absolute inset-0" style={{ background: bgColor }} />
            <input
              type="color" value={bgColor}
              onChange={(e) => onBgColor(e.target.value)}
              className="absolute inset-0 w-[200%] h-[200%] -top-1 -left-1 cursor-pointer opacity-0"
              aria-label={t('ed_background')}
            />
          </div>
          <input
            type="text" value={bgColor}
            onChange={(e) => onBgColor(e.target.value)}
            className="flex-1 text-[11px] font-mono text-[var(--text-primary)] bg-[var(--bg-3)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-2 focus:outline-none focus:border-[var(--accent)]/50 uppercase"
            maxLength={9}
          />
        </div>
      </div>

      {/* Current size */}
      <div className="space-y-2">
        <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{t('ed_canvas_size') || 'Size'}</p>
        <div className="grid grid-cols-2 gap-1.5">
          <label className="flex items-center gap-1.5 bg-[var(--bg-3)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-2">
            <span className="text-[10px] text-[var(--text-muted)]">W</span>
            <input
              type="number" value={canvasW}
              onChange={(e) => onCanvasSize(Math.max(1, +e.target.value || 1), canvasH)}
              className="w-full bg-transparent text-[11px] font-mono text-[var(--text-primary)] focus:outline-none tabular-nums"
            />
          </label>
          <label className="flex items-center gap-1.5 bg-[var(--bg-3)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-2">
            <span className="text-[10px] text-[var(--text-muted)]">H</span>
            <input
              type="number" value={canvasH}
              onChange={(e) => onCanvasSize(canvasW, Math.max(1, +e.target.value || 1))}
              className="w-full bg-transparent text-[11px] font-mono text-[var(--text-primary)] focus:outline-none tabular-nums"
            />
          </label>
        </div>
      </div>

      {/* Presets */}
      <div className="space-y-1">
        <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide px-0.5">{t('ed_presets') || 'Presets'}</p>
        {Object.entries(presets).filter(([k]) => k !== 'custom').map(([key, p]) => {
          const active = p.w === canvasW && p.h === canvasH
          return (
            <button
              key={key}
              onClick={() => onCanvasSize(p.w, p.h)}
              className={cn(
                'w-full text-right px-3 py-2 rounded-xl text-xs transition-colors',
                active
                  ? 'text-[var(--accent)] bg-[var(--accent-dim)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-3)] hover:text-[var(--text-primary)]',
              )}
            >
              {p.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
