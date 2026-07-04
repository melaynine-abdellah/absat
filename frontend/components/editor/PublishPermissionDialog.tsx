'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  Send, Settings2, Type, ImageIcon, Palette, SlidersHorizontal,
  Info, Check, Lock, Minus,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { templatesApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'
import type { DesignElement } from '@/components/editor/DesignCanvas'

interface LayerPermissions {
  text:  boolean
  image: boolean
  color: boolean
  props: boolean
}

interface PublishPermissionDialogProps {
  open:          boolean
  onClose:       () => void
  templateId:    number
  elements:      DesignElement[]
  mode?:         'publish' | 'edit'
  initialPerms?: Record<string, LayerPermissions>
  onSuccess?:    (savedPerms?: Record<string, LayerPermissions>) => void
}

function defaultPerms(el: DesignElement): LayerPermissions {
  return { text: el.type === 'text', image: el.type === 'image', color: true, props: false }
}

function layerLabel(el: DesignElement): string {
  if (el.name) return el.name
  if (el.type === 'text' && el.text) {
    const trimmed = String(el.text).trim()
    return trimmed.length > 36 ? trimmed.slice(0, 36) + '…' : trimmed
  }
  return `${el.type} — ${el.id}`
}

function layerTypeIcon(type: DesignElement['type']) {
  if (type === 'text')  return <Type      className="h-3.5 w-3.5" />
  if (type === 'image') return <ImageIcon className="h-3.5 w-3.5" />
  return <SlidersHorizontal className="h-3.5 w-3.5" />
}

const PERM_TINT: Record<string, string> = {
  text:  'text-blue-400',
  image: 'text-purple-400',
  color: 'text-rose-400',
  props: 'text-amber-400',
}

/* ─── On/off switch ──────────────────────────────────────────────────────── */
function PermSwitch({ active, onClick, title }: { active: boolean; onClick: () => void; title: string }) {
  return (
    <button
      type="button" role="switch" aria-checked={active} onClick={onClick} title={title} aria-label={title}
      className="relative h-6 w-11 rounded-full shrink-0 transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/50"
      style={{
        background: active ? 'var(--accent)' : 'var(--bg-4)',
        border: `1px solid ${active ? 'transparent' : 'var(--border-default)'}`,
        boxShadow: active ? '0 0 12px rgba(var(--accent-rgb),0.35)' : 'none',
      }}
    >
      <span
        className="absolute top-1/2 h-4 w-4 rounded-full bg-white shadow-sm transition-all duration-200"
        style={{ transform: 'translateY(-50%)', insetInlineStart: active ? 'calc(100% - 19px)' : '3px' }}
      />
    </button>
  )
}

/* ─── Quick-preset chip ──────────────────────────────────────────────────── */
function PresetChip({
  icon: Icon, onClick, children,
}: { icon: React.ElementType; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" onClick={onClick}
      className="flex items-center gap-1.5 h-7 px-3 rounded-full text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
      style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--border-active)' }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-subtle)' }}
    >
      <Icon className="h-3 w-3" />
      {children}
    </button>
  )
}

export function PublishPermissionDialog({
  open, onClose, templateId, elements,
  mode = 'publish', initialPerms, onSuccess,
}: PublishPermissionDialogProps) {
  const { t }      = useTranslation()
  const isEditMode = mode === 'edit'

  const PERM_COLS: Array<{
    key: keyof LayerPermissions
    icon: React.ReactNode
    label: string
    appliesTo: Array<DesignElement['type']> | 'all'
  }> = [
    { key: 'text',  icon: <Type             className="h-3.5 w-3.5" />, label: t('pub_col_text'),  appliesTo: ['text']  },
    { key: 'image', icon: <ImageIcon        className="h-3.5 w-3.5" />, label: t('pub_col_image'), appliesTo: ['image'] },
    { key: 'color', icon: <Palette          className="h-3.5 w-3.5" />, label: t('pub_col_color'), appliesTo: 'all'     },
    { key: 'props', icon: <SlidersHorizontal className="h-3.5 w-3.5" />, label: t('pub_col_props'), appliesTo: 'all'    },
  ]

  function appliesTo(col: typeof PERM_COLS[number], el: DesignElement) {
    return col.appliesTo === 'all' || col.appliesTo.includes(el.type)
  }

  function buildInitialPerms(): Record<string, LayerPermissions> {
    const base = Object.fromEntries(elements.map((el) => [el.id, defaultPerms(el)]))
    if (!initialPerms) return base
    return { ...base, ...initialPerms }
  }

  const [perms,      setPerms]      = useState<Record<string, LayerPermissions>>(buildInitialPerms)
  const [submitting, setSubmitting] = useState(false)
  const [submitted,  setSubmitted]  = useState(false)

  useEffect(() => {
    if (!open) return
    setPerms(buildInitialPerms())
    setSubmitted(false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, elements])

  const visibleElements = elements.filter((el) => !(el.type === 'rect' && el.id === 'accent-bar'))

  function toggle(layerId: string, perm: keyof LayerPermissions) {
    setPerms((prev) => {
      const current = prev[layerId] ?? defaultPerms(elements.find((e) => e.id === layerId)!)
      return { ...prev, [layerId]: { ...current, [perm]: !current[perm] } }
    })
  }

  function setAll(mk: (el: DesignElement) => LayerPermissions) {
    setPerms((prev) => {
      const next = { ...prev }
      visibleElements.forEach((el) => { next[el.id] = mk(el) })
      return next
    })
  }
  const applyAllEditable = () => setAll((el) => ({ text: el.type === 'text', image: el.type === 'image', color: true, props: true }))
  const applyTextOnly    = () => setAll((el) => ({ text: el.type === 'text', image: false, color: el.type === 'text', props: false }))
  const applyLockAll     = () => setAll(() => ({ text: false, image: false, color: false, props: false }))

  function toggleColumn(col: typeof PERM_COLS[number]) {
    const applicable = visibleElements.filter((el) => appliesTo(col, el))
    if (applicable.length === 0) return
    const allOn = applicable.every((el) => (perms[el.id] ?? defaultPerms(el))[col.key])
    setPerms((prev) => {
      const next = { ...prev }
      applicable.forEach((el) => {
        const cur = next[el.id] ?? defaultPerms(el)
        next[el.id] = { ...cur, [col.key]: !allOn }
      })
      return next
    })
  }

  async function handleSubmit() {
    setSubmitting(true)
    try {
      if (isEditMode) {
        await templatesApi.update(templateId, { editable_layers: perms })
      } else {
        await templatesApi.publish(templateId, perms as unknown as Record<string, Record<string, boolean>>)
      }
      setSubmitted(true)
      setTimeout(() => {
        setSubmitted(false)
        onSuccess?.(perms)
        onClose()
      }, 1400)
    } catch {
      setSubmitting(false)
    }
  }

  const titleIcon   = isEditMode
    ? <Settings2 className="h-4 w-4 text-[var(--accent)]" />
    : <Send      className="h-4 w-4 text-[var(--accent)]" />
  const dialogTitle = isEditMode ? t('pub_edit_title') : t('pub_title')
  const subtitle    = isEditMode ? t('pub_edit_subtitle') : t('pub_subtitle')
  const submitLabel = isEditMode ? t('pub_edit_submit') : t('pub_submit')
  const successMsg  = isEditMode ? t('pub_edit_success') : t('pub_success')

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !submitting && onClose()}>
      <DialogContent
        className="max-w-2xl p-0 gap-0 overflow-hidden"
        style={{
          background: 'var(--bg-2)',
          border: '1px solid var(--border-default)',
          borderRadius: 20,
          boxShadow: '0 32px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(var(--fg-rgb),0.04)',
        }}
      >
        {/* ── Header ──────────────────────────────────────────────────── */}
        <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
          <DialogTitle className="flex items-center gap-3 text-base font-bold text-[var(--text-primary)]">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--accent-dim)', border: '1px solid rgba(var(--accent-rgb),0.15)' }}
            >
              {titleIcon}
            </div>
            <div>
              <p className="text-[15px] font-bold leading-tight">{dialogTitle}</p>
              <p className="text-[12px] text-[var(--text-muted)] font-normal mt-0.5 leading-snug">{subtitle}</p>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 py-5 space-y-4">

          {/* ── Quick presets ────────────────────────────────────────── */}
          {visibleElements.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] text-[var(--text-muted)] font-medium">{t('pub_quick')}</span>
              <PresetChip icon={Check} onClick={applyAllEditable}>{t('pub_preset_all')}</PresetChip>
              <PresetChip icon={Type}  onClick={applyTextOnly}>{t('pub_preset_text')}</PresetChip>
              <PresetChip icon={Lock}  onClick={applyLockAll}>{t('pub_preset_lock')}</PresetChip>
            </div>
          )}

          {/* ── Permission matrix ────────────────────────────────────── */}
          {visibleElements.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] text-center py-6">{t('pub_no_layers')}</p>
          ) : (
            <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid var(--border-subtle)' }}>
              {/* Column headers (click to toggle the whole column) */}
              <div className="flex items-center gap-3 px-3.5 py-2.5" style={{ background: 'var(--bg-3)', borderBottom: '1px solid var(--border-subtle)' }}>
                <div className="flex-1 min-w-0 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  {t('pub_col_layer')}
                </div>
                <div className="grid grid-cols-4 gap-1.5 shrink-0">
                  {PERM_COLS.map((col) => (
                    <button
                      key={col.key}
                      type="button"
                      onClick={() => toggleColumn(col)}
                      title={t('pub_apply_all')}
                      className="w-14 flex flex-col items-center gap-1 py-1 rounded-lg hover:bg-[var(--bg-4)] transition-colors"
                    >
                      <span className={cn('opacity-90', PERM_TINT[col.key])}>{col.icon}</span>
                      <span className="text-[9px] font-semibold text-[var(--text-secondary)] leading-none">{col.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Rows */}
              <div className="max-h-[300px] overflow-y-auto scroll-thin">
                {visibleElements.map((el, i) => {
                  const p = perms[el.id] ?? defaultPerms(el)
                  return (
                    <motion.div
                      key={el.id}
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.025 }}
                      className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-[var(--bg-3)]"
                      style={{ borderTop: i === 0 ? 'none' : '1px solid var(--border-subtle)' }}
                    >
                      {/* Layer identity */}
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <span
                          className="w-7 h-7 rounded-lg grid place-items-center shrink-0 text-[var(--text-muted)]"
                          style={{ background: 'var(--bg-4)', border: '1px solid var(--border-subtle)' }}
                        >
                          {layerTypeIcon(el.type)}
                        </span>
                        <span className="text-[12px] font-medium text-[var(--text-primary)] truncate">{layerLabel(el)}</span>
                      </div>

                      {/* Permission switches */}
                      <div className="grid grid-cols-4 gap-1.5 shrink-0">
                        {PERM_COLS.map((col) => {
                          const applies = appliesTo(col, el)
                          return (
                            <div key={col.key} className="w-14 flex justify-center">
                              {applies ? (
                                <PermSwitch
                                  active={p[col.key]}
                                  onClick={() => toggle(el.id, col.key)}
                                  title={`${col.label} — ${p[col.key] ? t('pub_editable_on') : t('pub_editable_off')}`}
                                />
                              ) : (
                                <span title={t('pub_na')} className="text-[var(--text-muted)] opacity-25 grid place-items-center h-6">
                                  <Minus className="h-3.5 w-3.5" />
                                </span>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            </div>
          )}

          {/* ── Publish note ─────────────────────────────────────────── */}
          {!isEditMode && (
            <div
              className="flex items-start gap-2.5 p-3.5 rounded-xl"
              style={{ background: 'var(--accent-dim)', border: '1px solid rgba(var(--accent-rgb),0.14)' }}
            >
              <Info className="h-3.5 w-3.5 text-[var(--accent)] shrink-0 mt-0.5" />
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">{t('pub_note')}</p>
            </div>
          )}
        </div>

        {/* ── Footer ──────────────────────────────────────────────────── */}
        <DialogFooter className="px-6 pb-6 pt-0" style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={submitting}>
            {t('cancel')}
          </Button>
          <Button
            variant="accent" size="sm" onClick={handleSubmit} loading={submitting}
            disabled={submitted || visibleElements.length === 0}
            className={!isEditMode ? 'shadow-[0_0_20px_rgba(var(--accent-rgb),0.15)]' : ''}
          >
            {submitted ? (
              <><Check className="h-3.5 w-3.5" /> {successMsg}</>
            ) : isEditMode ? (
              t('pub_edit_submit')
            ) : (
              <><Send className="h-3.5 w-3.5" /> {submitLabel}</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
