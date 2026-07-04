'use client'

/**
 * EditorDock — the editor-role counterpart to FloatingDock.
 *
 * Editors don't design; they fill the fields a designer/admin marked editable.
 * So this dock keeps the same futuristic glass language as FloatingDock but
 * exposes only what an editor needs: a "Content" panel (the guided fields) and
 * a "View" panel (zoom). Right rail, panels open to the LEFT (RTL).
 */
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Sparkles, Frame, X, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import { EditorFieldsPanel } from './EditorFieldsPanel'
import type { DesignElement, LayerPermissions } from './DesignCanvas'

type PanelId = 'content' | 'view'

const GLASS: React.CSSProperties = {
  background: 'color-mix(in srgb, var(--bg-2) 82%, transparent)',
  backdropFilter: 'blur(22px) saturate(1.5)',
  WebkitBackdropFilter: 'blur(22px) saturate(1.5)',
  border: '1px solid color-mix(in srgb, var(--fg-rgb, 255 255 255) 10%, transparent)',
}

interface EditorDockProps {
  elements:        DesignElement[]
  editableLayers:  Record<string, LayerPermissions>
  selectedId:      string | null
  onSelect:        (id: string) => void
  onFieldChange:   (id: string, updates: Partial<DesignElement>) => void
  onReplaceImage:  (id: string) => void
  zoom:            number
  onZoomIn:        () => void
  onZoomOut:       () => void
  onZoomFit:       () => void
}

export function EditorDock(props: EditorDockProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState<PanelId | null>('content')   // content open by default

  const BUTTONS: Array<{ id: PanelId; icon: React.ComponentType<{ className?: string }>; label: string }> = [
    { id: 'content', icon: Sparkles, label: t('es_edit_title') },
    { id: 'view',    icon: Frame,    label: t('ed_canvas') },
  ]
  const titleFor: Record<PanelId, string> = {
    content: t('es_edit_title'),
    view:    t('ed_canvas'),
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
              width: open === 'view' ? 230 : 320,
              maxHeight: 'calc(100vh - 120px)',
              boxShadow: '0 24px 70px rgba(0,0,0,0.55), 0 0 0 1px rgba(var(--fg-rgb),0.03)',
            }}
          >
            {open === 'content' ? (
              <>
                {/* close affordance over the panel's own header */}
                <button
                  onClick={() => setOpen(null)}
                  className="absolute top-3 left-3 z-10 h-6 w-6 grid place-items-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)] transition-colors"
                  title={t('es_close') || 'Close'}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                <div className="flex-1 min-h-0 overflow-hidden">
                  <EditorFieldsPanel
                    elements={props.elements}
                    editableLayers={props.editableLayers}
                    selectedId={props.selectedId}
                    onSelect={props.onSelect}
                    onFieldChange={props.onFieldChange}
                    onReplaceImage={props.onReplaceImage}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 px-4 h-11 shrink-0 border-b border-[var(--border-subtle)]">
                  <span className="text-[12px] font-bold tracking-wide text-[var(--text-primary)] flex-1">{titleFor.view}</span>
                  <button
                    onClick={() => setOpen(null)}
                    className="h-6 w-6 grid place-items-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)] transition-colors"
                    title={t('es_close') || 'Close'}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="p-3 space-y-3">
                  <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{t('ed_zoom')}</p>
                  <div className="flex items-center gap-1.5">
                    <button onClick={props.onZoomOut} className="h-9 flex-1 grid place-items-center rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors" style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }} title="Zoom out">
                      <ZoomOut className="h-4 w-4" />
                    </button>
                    <span className="w-14 text-center text-[12px] font-mono text-[var(--text-primary)] tabular-nums">{Math.round(props.zoom * 100)}%</span>
                    <button onClick={props.onZoomIn} className="h-9 flex-1 grid place-items-center rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors" style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }} title="Zoom in">
                      <ZoomIn className="h-4 w-4" />
                    </button>
                  </div>
                  <button onClick={props.onZoomFit} className="w-full h-9 flex items-center justify-center gap-1.5 rounded-xl text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors" style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}>
                    <Maximize2 className="h-3.5 w-3.5" />
                    {t('ed_fit') || 'Fit'}
                  </button>
                </div>
              </>
            )}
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
                  active ? 'text-white' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)]',
                )}
                style={active ? {
                  background: 'linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 70%, #000))',
                  boxShadow: '0 0 0 1px color-mix(in srgb, var(--accent) 60%, transparent), 0 6px 22px rgba(var(--accent-rgb),0.45)',
                } : undefined}
              >
                <Icon className="h-[18px] w-[18px]" />
              </button>

              {active && (
                <motion.span
                  layoutId="editor-dock-active"
                  className="absolute -right-[7px] top-1/2 -translate-y-1/2 w-1 h-6 rounded-full"
                  style={{ background: 'var(--accent)', boxShadow: '0 0 10px rgba(var(--accent-rgb),0.8)' }}
                />
              )}

              {!active && (
                <span
                  className="pointer-events-none absolute right-[calc(100%+10px)] top-1/2 -translate-y-1/2 whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-medium text-[var(--text-primary)] opacity-0 group-hover:opacity-100 transition-opacity duration-100 shadow-xl"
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
