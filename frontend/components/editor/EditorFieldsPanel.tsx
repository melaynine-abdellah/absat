'use client'

import { motion } from 'framer-motion'
import { Type, ImageIcon, Palette, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import type { DesignElement, LayerPermissions } from './DesignCanvas'

interface EditorFieldsPanelProps {
  elements:        DesignElement[]
  editableLayers:  Record<string, LayerPermissions>
  selectedId:      string | null
  onSelect:        (id: string) => void
  onFieldChange:   (id: string, updates: Partial<DesignElement>) => void
  onReplaceImage:  (id: string) => void
}

type FieldKind = 'text' | 'image' | 'color'

interface Field {
  el:      DesignElement
  perms:   LayerPermissions
  /** Which controls this field exposes, derived from the element + its permissions. */
  text:    boolean
  image:   boolean
  color:   boolean
  primary: FieldKind
}

/** Turn an element id like "headline-2" or "news_title" into a human label. */
function labelFromId(id: string): string {
  const base = id.replace(/[-_]?\d+$/, '').replace(/[-_]+/g, ' ').trim()
  if (!base) return ''
  return base.charAt(0).toUpperCase() + base.slice(1)
}

/* ─── Image thumbnail ─────────────────────────────────────────────────────── */
function Thumb({ src }: { src?: string }) {
  return (
    <div
      className="w-11 h-11 rounded-lg overflow-hidden shrink-0 flex items-center justify-center"
      style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}
    >
      {src
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={src} alt="" className="w-full h-full object-cover" />
        : <ImageIcon className="h-4 w-4 text-[var(--text-muted)]" />}
    </div>
  )
}

/* ─── Inline colour control ───────────────────────────────────────────────── */
function ColorControl({ value, onChange }: { value?: string; onChange: (v: string) => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-wide w-12 shrink-0">
        {t('es_color_label')}
      </span>
      <div
        className="flex items-center gap-1.5 h-7 flex-1 rounded-lg px-1.5"
        style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}
      >
        <div className="relative w-5 h-5 rounded overflow-hidden shrink-0" style={{ border: '1px solid rgba(var(--fg-rgb),0.1)' }}>
          <div className="absolute inset-0 pointer-events-none" style={{ background: value && value !== 'transparent' ? value : '#000' }} />
          <input
            type="color"
            value={value && value !== 'transparent' ? value : '#000000'}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 w-[200%] h-[200%] -top-1 -left-1 cursor-pointer opacity-0"
            aria-label={t('es_color_label')}
          />
        </div>
        <input
          type="text"
          value={value ?? '#000000'}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 bg-transparent text-[11px] text-[var(--text-primary)] focus:outline-none font-mono uppercase min-w-0"
          maxLength={9}
        />
      </div>
    </div>
  )
}

/* ─── Field card ──────────────────────────────────────────────────────────── */
function FieldCard({
  field, index, active, onSelect, onFieldChange, onReplaceImage,
}: {
  field: Field; index: number; active: boolean
  onSelect: () => void
  onFieldChange: (updates: Partial<DesignElement>) => void
  onReplaceImage: () => void
}) {
  const { t } = useTranslation()
  const { el } = field
  const customLabel = labelFromId(el.id)
  const kindLabel =
    field.primary === 'image' ? t('es_field_image')
    : field.primary === 'color' ? t('es_color_label')
    : t('es_field_text')
  const title = customLabel || kindLabel
  const KindIcon = field.primary === 'image' ? ImageIcon : field.primary === 'color' ? Palette : Type

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'rounded-2xl p-3 transition-colors cursor-default',
      )}
      style={{
        background: active ? 'rgba(var(--accent-rgb),0.05)' : 'var(--bg-2)',
        border: `1px solid ${active ? 'rgba(var(--accent-rgb),0.35)' : 'var(--border-subtle)'}`,
        boxShadow: active ? '0 0 0 3px rgba(var(--accent-rgb),0.06)' : undefined,
      }}
      onClick={onSelect}
    >
      {/* Header */}
      <div className="flex items-center gap-2 mb-2.5">
        <div
          className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
          style={{
            background: active ? 'var(--accent)' : 'var(--bg-3)',
            color: active ? '#040408' : 'var(--text-muted)',
          }}
        >
          <KindIcon className="h-3 w-3" />
        </div>
        <p className="text-xs font-semibold text-[var(--text-primary)] truncate flex-1">{title}</p>
        <span className="text-[9px] font-mono text-[var(--text-muted)] tabular-nums shrink-0">
          {String(index + 1).padStart(2, '0')}
        </span>
      </div>

      {/* Text control */}
      {field.text && (
        <textarea
          value={el.text ?? ''}
          onChange={(e) => onFieldChange({ text: e.target.value })}
          onFocus={onSelect}
          rows={2}
          dir="auto"
          placeholder={t('es_field_text')}
          className="w-full rounded-lg px-2.5 py-2 text-xs text-[var(--text-primary)] resize-none focus:outline-none leading-relaxed transition-colors"
          style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}
          onClick={(e) => e.stopPropagation()}
        />
      )}

      {/* Image control */}
      {field.image && (
        <div className="flex items-center gap-2.5">
          <Thumb src={el.src} />
          <button
            onClick={(e) => { e.stopPropagation(); onSelect(); onReplaceImage() }}
            className="flex-1 h-9 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors"
            style={{ background: 'var(--bg-3)', border: '1px solid var(--border-default)' }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--border-active)' }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-default)' }}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            {t('ed_replace_image')}
          </button>
        </div>
      )}

      {/* Colour control — shown when the layer allows colour edits */}
      {field.color && (
        <div className={cn(field.text || field.image ? 'mt-2.5' : '')} onClick={(e) => e.stopPropagation()}>
          <ColorControl value={el.fill} onChange={(v) => onFieldChange({ fill: v })} />
        </div>
      )}
    </motion.div>
  )
}

/* ─── Panel ───────────────────────────────────────────────────────────────── */
export function EditorFieldsPanel({
  elements, editableLayers, selectedId, onSelect, onFieldChange, onReplaceImage,
}: EditorFieldsPanelProps) {
  const { t } = useTranslation()

  const fields: Field[] = elements.flatMap((el) => {
    const perms = editableLayers[el.id]
    if (!perms) return []
    const text  = !!perms.text  && el.type === 'text'
    const image = !!perms.image && el.type === 'image'
    const color = !!perms.color && (el.type === 'text' || el.type === 'rect' || el.type === 'circle' || el.type === 'line')
    if (!text && !image && !color) return []
    const primary: FieldKind = image ? 'image' : text ? 'text' : 'color'
    return [{ el, perms, text, image, color, primary }]
  })

  return (
    <div className="h-full flex flex-col" style={{ background: 'var(--bg-1)' }}>
      {/* Header */}
      <div
        className="px-4 py-3 shrink-0"
        style={{ borderBottom: '1px solid var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2">
          <div
            className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: 'rgba(var(--accent-rgb),0.12)' }}
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
          </div>
          <p className="text-sm font-bold text-[var(--text-primary)]">{t('es_edit_title')}</p>
        </div>
        <p className="text-[11px] text-[var(--text-muted)] mt-1.5 leading-snug">
          {fields.length === 0
            ? t('es_edit_sub')
            : fields.length === 1
            ? t('es_fields_one')
            : t('es_fields_many', { n: fields.length })}
        </p>
      </div>

      {/* Fields */}
      <div className="flex-1 overflow-y-auto scroll-thin p-3 space-y-2.5">
        {fields.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center gap-3 py-16 px-4">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center"
              style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}
            >
              <Sparkles className="h-4 w-4 text-[var(--text-muted)]" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[var(--text-secondary)]">{t('es_empty_title')}</p>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed mt-1 max-w-[200px]">
                {t('es_empty_desc')}
              </p>
            </div>
          </div>
        ) : (
          fields.map((field, i) => (
            <FieldCard
              key={field.el.id}
              field={field}
              index={i}
              active={selectedId === field.el.id}
              onSelect={() => onSelect(field.el.id)}
              onFieldChange={(updates) => onFieldChange(field.el.id, updates)}
              onReplaceImage={() => onReplaceImage(field.el.id)}
            />
          ))
        )}
      </div>
    </div>
  )
}
