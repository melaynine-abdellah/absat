'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { AlignLeft, AlignCenter, AlignRight, Bold, Italic, ChevronDown, ImageIcon, MousePointer2, Lock, RotateCcw, SquareDashed, Trash2, Move, Palette, Type, Layers } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import type { DesignElement, LayerPermissions } from './DesignCanvas'

interface PropertyPanelProps {
  selected:        DesignElement | null
  onChange:        (updates: Partial<DesignElement>) => void
  permissions?:    LayerPermissions
  onReplaceImage?: () => void
  onEditMask?:     () => void
}

const BLEND_MODES: { value: string; key: string }[] = [
  { value: 'source-over', key: 'ed_blend_normal' },
  { value: 'multiply',    key: 'Multiply'      },
  { value: 'screen',      key: 'Screen'        },
  { value: 'overlay',     key: 'Overlay'       },
  { value: 'darken',      key: 'Darken'        },
  { value: 'lighten',     key: 'Lighten'       },
  { value: 'color-dodge', key: 'Color Dodge'   },
  { value: 'color-burn',  key: 'Color Burn'    },
  { value: 'hard-light',  key: 'Hard Light'    },
  { value: 'soft-light',  key: 'Soft Light'    },
  { value: 'difference',  key: 'Difference'    },
  { value: 'exclusion',   key: 'Exclusion'     },
  { value: 'hue',         key: 'Hue'           },
  { value: 'saturation',  key: 'Saturation'    },
  { value: 'color',       key: 'Color'         },
  { value: 'luminosity',  key: 'Luminosity'    },
]

/* ─── Primitives ─────────────────────────────────────────────────────────── */

function NumInput({ label, value, onChange, min, max, step = 1, unit }: {
  label: string; value: number; onChange: (v: number) => void
  min?: number; max?: number; step?: number; unit?: string
}) {
  return (
    <div className="space-y-1">
      <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{label}</p>
      <div className="relative">
        <input
          type="number"
          value={Math.round(value * 10) / 10}
          onChange={(e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) onChange(v) }}
          min={min} max={max} step={step}
          className="w-full h-7 rounded-lg px-2 text-xs text-[var(--text-primary)] focus:outline-none transition-colors"
          style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)', paddingRight: unit ? '1.5rem' : undefined }}
          onFocus={(e) => { e.currentTarget.style.borderColor = 'rgba(var(--accent-rgb),0.4)' }}
          onBlur={(e) => { e.currentTarget.style.borderColor = 'var(--border-subtle)' }}
        />
        {unit && <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-[var(--text-muted)] pointer-events-none">{unit}</span>}
      </div>
    </div>
  )
}

function ColorInput({ label, value, onChange }: { label: string; value?: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1">
      <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{label}</p>
      <div className="flex items-center gap-1.5 h-7 rounded-lg px-1.5 transition-colors" style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}>
        <div className="relative w-5 h-5 rounded overflow-hidden shrink-0" style={{ border: '1px solid rgba(var(--fg-rgb),0.1)' }}>
          <div className="absolute inset-0 pointer-events-none" style={{ background: value && value !== 'transparent' ? value : 'transparent' }} />
          {(!value || value === 'transparent') && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-full h-px bg-red-500 rotate-45" />
            </div>
          )}
          <input type="color" value={value && value !== 'transparent' ? value : '#000000'} onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 w-[200%] h-[200%] -top-1 -left-1 cursor-pointer opacity-0" aria-label={label} />
        </div>
        <input type="text" value={value ?? '#000000'} onChange={(e) => onChange(e.target.value)}
          className="flex-1 bg-transparent text-[11px] text-[var(--text-primary)] focus:outline-none font-mono uppercase" maxLength={9} />
      </div>
    </div>
  )
}

function Slider({ label, value, onChange, min = 0, max = 100, unit = '%' }: {
  label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; unit?: string
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{label}</p>
        <span className="text-[10px] text-[var(--text-secondary)] tabular-nums font-mono">{Math.round(value)}{unit}</span>
      </div>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1 rounded-full appearance-none cursor-pointer" style={{ accentColor: 'var(--accent)', background: 'var(--bg-4)' }} />
    </div>
  )
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between cursor-pointer gap-2">
      <span className="text-xs text-[var(--text-secondary)]">{label}</span>
      <button onClick={() => onChange(!value)}
        className={cn('relative w-8 h-4 rounded-full transition-colors shrink-0', value ? 'bg-[var(--accent)]' : 'bg-[var(--bg-4)]')}
        style={{ boxShadow: value ? '0 0 12px rgba(var(--accent-rgb),0.2)' : undefined }}>
        <span className={cn('absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all shadow-sm', value ? 'left-[18px]' : 'left-0.5')} />
      </button>
    </label>
  )
}

function Select({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]
}) {
  return (
    <div className="space-y-1">
      <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{label}</p>
      <div className="relative">
        <select value={value} onChange={(e) => onChange(e.target.value)}
          className="w-full h-7 rounded-lg px-2 pr-6 text-xs text-[var(--text-primary)] focus:outline-none appearance-none cursor-pointer transition-colors"
          style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 text-[var(--text-muted)] pointer-events-none" />
      </div>
    </div>
  )
}

function Segmented({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]
}) {
  return (
    <div className="space-y-1">
      <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{label}</p>
      <div className="flex gap-1 p-0.5 rounded-lg" style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}>
        {options.map((o) => (
          <button key={o.value} onClick={() => onChange(o.value)}
            className={cn('flex-1 h-6 rounded-md text-[10px] font-medium transition-colors',
              value === o.value ? 'bg-[var(--accent)] text-[#040408]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]')}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function LockedSection({ locked, children }: { locked: boolean; children: React.ReactNode }) {
  if (!locked) return <>{children}</>
  return <div className="relative pointer-events-none select-none opacity-30">{children}</div>
}

const FONT_FAMILIES = [
  { value: 'Alakhbar, sans-serif',        label: 'الأخبار — Alakhbar'        },
  { value: 'AlJazeeraArabic, sans-serif', label: 'الجزيرة — Al Jazeera'      },
  { value: 'Arial, sans-serif',        label: 'Arial'           },
  { value: 'Georgia, serif',           label: 'Georgia'         },
  { value: 'Courier New, monospace',   label: 'Courier New'     },
  { value: 'Impact, sans-serif',       label: 'Impact'          },
  { value: 'Trebuchet MS, sans-serif', label: 'Trebuchet MS'    },
  { value: 'Verdana, sans-serif',      label: 'Verdana'         },
  { value: 'Times New Roman, serif',   label: 'Times New Roman' },
]

const FONT_SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 42, 48, 56, 64, 72, 96, 120]

/* ─── Tab definitions ────────────────────────────────────────────────────── */
type TabId = 'transform' | 'style' | 'text' | 'image' | 'mask'

interface TabDef {
  id:    TabId
  icon:  React.ElementType
  label: string
  show?: (el: DesignElement) => boolean
}

const TABS: TabDef[] = [
  { id: 'transform', icon: Move,        label: 'Transform' },
  { id: 'style',     icon: Palette,     label: 'Style'     },
  { id: 'text',      icon: Type,        label: 'Text',  show: (el) => el.type === 'text'  },
  { id: 'image',     icon: Layers,      label: 'Image', show: (el) => el.type === 'image' },
  { id: 'mask',      icon: SquareDashed, label: 'Mask'  },
]

/* ─── Main panel ─────────────────────────────────────────────────────────── */
export function PropertyPanel({ selected, onChange, permissions, onReplaceImage, onEditMask }: PropertyPanelProps) {
  const { t } = useTranslation()
  const propsLocked = permissions != null && !permissions.props
  const colorLocked = permissions != null && !permissions.color
  const textLocked  = permissions != null && !permissions.text
  const imageLocked = permissions != null && !permissions.image
  const isLocked    = !!selected?.locked

  const [activeTab, setActiveTab] = useState<TabId>('transform')

  /* Switch to the most relevant tab when selection changes */
  useEffect(() => {
    if (!selected) return
    if (selected.type === 'text')  setActiveTab('text')
    else if (selected.type === 'image') setActiveTab('image')
    else setActiveTab('transform')
  }, [selected?.id, selected?.type])

  const visibleTabs = TABS.filter((t) => !t.show || (selected && t.show(selected)))

  return (
    <div className="h-full flex flex-col" style={{ background: 'var(--bg-1)' }}>

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="px-4 py-2.5 flex items-center justify-between shrink-0"
        style={{ borderBottom: '1px solid var(--border-subtle)' }}>
        <p className="editor-section-label">{t('ed_properties')}</p>
        {selected && (
          <span className={cn(
            'text-[9px] font-semibold px-1.5 py-0.5 rounded border uppercase tracking-wide',
            selected.type === 'text'   && 'text-blue-400 bg-blue-400/8 border-blue-400/15',
            selected.type === 'rect'   && 'text-[var(--accent)] bg-[var(--accent-dim)] border-[var(--accent)]/15',
            selected.type === 'circle' && 'text-purple-400 bg-purple-400/8 border-purple-400/15',
            selected.type === 'image'  && 'text-green-400 bg-green-400/8 border-green-400/15',
            selected.type === 'line'   && 'text-orange-400 bg-orange-400/8 border-orange-400/15',
          )}>
            {selected.type}
          </span>
        )}
      </div>

      {/* ── No selection ───────────────────────────────────────────── */}
      {!selected && (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 px-4 text-center">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center"
            style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}>
            <MousePointer2 className="h-4 w-4 text-[var(--text-muted)]" />
          </div>
          <p className="text-[11px] font-medium text-[var(--text-muted)] leading-relaxed">
            {t('ed_select_hint')}
          </p>
        </div>
      )}

      {selected && (
        <>
          {/* ── Locked notice ────────────────────────────────────────── */}
          {isLocked && (
            <div className="mx-3 mt-3 rounded-xl p-2.5 flex items-center gap-2"
              style={{ background: 'rgba(var(--accent-rgb),0.06)', border: '1px solid rgba(var(--accent-rgb),0.18)' }}>
              <Lock className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
              <p className="text-[10px] text-[var(--text-muted)] flex-1">{t('ed_locked_desc')}</p>
              <button onClick={() => onChange({ locked: false })}
                className="h-5 px-2 rounded-md text-[9px] font-semibold text-[#040408] bg-[var(--accent)] hover:opacity-90 transition-opacity shrink-0">
                {t('ed_unlock')}
              </button>
            </div>
          )}

          {/* ── Icon tab bar ──────────────────────────────────────────── */}
          <div className="flex items-center gap-1 px-3 pt-3 pb-1 shrink-0">
            {visibleTabs.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  title={tab.label}
                  className={cn(
                    'relative flex-1 flex flex-col items-center justify-center gap-1 h-12 rounded-xl transition-all duration-150',
                    isActive
                      ? 'bg-[var(--accent)] text-[#040408]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)]'
                  )}
                  style={isActive ? { boxShadow: '0 2px 12px rgba(var(--accent-rgb),0.25)' } : undefined}
                >
                  <Icon className="h-4 w-4" />
                  <span className="text-[8px] font-semibold uppercase tracking-wide leading-none">
                    {tab.label}
                  </span>
                </button>
              )
            })}
          </div>

          {/* ── Tab content ───────────────────────────────────────────── */}
          <div className="flex-1 overflow-y-auto scroll-thin">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.1 }}
                className={cn('p-3 space-y-4', isLocked && 'pointer-events-none opacity-40 select-none')}
              >

                {/* ══ TRANSFORM TAB ══════════════════════════════════════ */}
                {activeTab === 'transform' && (
                  <LockedSection locked={propsLocked}>
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-1.5">
                        <NumInput label="X" value={selected.x} onChange={(v) => onChange({ x: v })} />
                        <NumInput label="Y" value={selected.y} onChange={(v) => onChange({ y: v })} />
                      </div>

                      {selected.type !== 'circle' && selected.type !== 'line' && selected.width !== undefined && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <NumInput label="W" value={selected.width ?? 0} min={4} onChange={(v) => onChange({ width: v })} />
                          <NumInput label="H" value={selected.height ?? 0} min={4} onChange={(v) => onChange({ height: v })} />
                        </div>
                      )}

                      {selected.type === 'circle' && (
                        <NumInput label="Radius" value={selected.radius ?? 50} min={2} onChange={(v) => onChange({ radius: v })} />
                      )}

                      <NumInput label="Rotation" value={selected.rotation ?? 0} min={-180} max={180} unit="°"
                        onChange={(v) => onChange({ rotation: v })} />
                    </div>
                  </LockedSection>
                )}

                {/* ══ STYLE TAB ══════════════════════════════════════════ */}
                {activeTab === 'style' && (
                  <div className="space-y-4">
                    {/* Opacity */}
                    <LockedSection locked={colorLocked}>
                      <div className="space-y-3">
                        <Slider label="Opacity" value={(selected.opacity ?? 1) * 100}
                          onChange={(v) => onChange({ opacity: v / 100 })} />

                        {selected.type !== 'image' && selected.type !== 'line' && (
                          <ColorInput label="Fill" value={selected.fill} onChange={(v) => onChange({ fill: v })} />
                        )}

                        {selected.type !== 'image' && (
                          <>
                            <ColorInput label="Stroke" value={selected.stroke} onChange={(v) => onChange({ stroke: v })} />
                            <NumInput label="Stroke Width" value={selected.strokeWidth ?? 0} min={0} max={40}
                              onChange={(v) => onChange({ strokeWidth: v })} />
                          </>
                        )}

                        {selected.type === 'rect' && (
                          <NumInput label="Corner Radius" value={selected.cornerRadius ?? 0} min={0} max={200}
                            onChange={(v) => onChange({ cornerRadius: v })} />
                        )}
                      </div>
                    </LockedSection>

                    {/* Separator */}
                    <div className="h-px -mx-3" style={{ background: 'var(--border-subtle)' }} />

                    {/* Shadow */}
                    <LockedSection locked={colorLocked}>
                      <div className="space-y-2">
                        <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">Shadow</p>
                        <Toggle label={t('ed_shadow_on')} value={!!selected.shadowEnabled}
                          onChange={(v) => onChange({ shadowEnabled: v })} />
                        {selected.shadowEnabled && (
                          <div className="space-y-2 pt-1">
                            <ColorInput label="Shadow color" value={selected.shadowColor ?? 'rgba(0,0,0,0.5)'}
                              onChange={(v) => onChange({ shadowColor: v })} />
                            <div className="grid grid-cols-2 gap-1.5">
                              <NumInput label="Blur" value={selected.shadowBlur ?? 10} min={0} max={60}
                                onChange={(v) => onChange({ shadowBlur: v })} />
                              <NumInput label="Offset X" value={selected.shadowOffsetX ?? 0}
                                onChange={(v) => onChange({ shadowOffsetX: v })} />
                            </div>
                            <NumInput label="Offset Y" value={selected.shadowOffsetY ?? 0}
                              onChange={(v) => onChange({ shadowOffsetY: v })} />
                          </div>
                        )}
                      </div>
                    </LockedSection>

                    {/* Separator */}
                    <div className="h-px -mx-3" style={{ background: 'var(--border-subtle)' }} />

                    {/* Blend mode */}
                    <LockedSection locked={colorLocked}>
                      <Select label={t('ed_blend')} value={selected.globalCompositeOperation ?? 'source-over'}
                        onChange={(v) => onChange({ globalCompositeOperation: v })}
                        options={BLEND_MODES.map((b) => ({
                          value: b.value,
                          label: b.key === 'ed_blend_normal' ? t('ed_blend_normal') : b.key,
                        }))} />
                    </LockedSection>
                  </div>
                )}

                {/* ══ TEXT TAB ═══════════════════════════════════════════ */}
                {activeTab === 'text' && selected.type === 'text' && (
                  <div className="space-y-3">
                    <LockedSection locked={colorLocked}>
                      <div className="space-y-3">
                        {/* Font family */}
                        <div className="space-y-1">
                          <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">Font</p>
                          <div className="relative">
                            <select value={selected.fontFamily ?? 'Arial, sans-serif'}
                              onChange={(e) => onChange({ fontFamily: e.target.value })}
                              className="w-full h-7 rounded-lg px-2 pr-6 text-xs text-[var(--text-primary)] focus:outline-none appearance-none cursor-pointer transition-colors"
                              style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}>
                              {FONT_FAMILIES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                            </select>
                            <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 text-[var(--text-muted)] pointer-events-none" />
                          </div>
                        </div>

                        {/* Font size */}
                        <div className="space-y-1">
                          <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">Size</p>
                          <div className="flex gap-1.5 items-center">
                            <input type="number" value={selected.fontSize ?? 28}
                              onChange={(e) => onChange({ fontSize: Number(e.target.value) })}
                              min={6} max={400}
                              className="w-14 h-7 rounded-lg px-2 text-xs text-[var(--text-primary)] focus:outline-none"
                              style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }} />
                            <div className="flex flex-wrap gap-0.5 flex-1">
                              {FONT_SIZES.filter((s) => s <= 72).map((s) => (
                                <button key={s} onClick={() => onChange({ fontSize: s })}
                                  className={cn('text-[9px] px-1 py-0.5 rounded transition-colors',
                                    selected.fontSize === s
                                      ? 'bg-[var(--accent)] text-[#040408] font-bold'
                                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-3)]')}>
                                  {s}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Style + Align */}
                        <div className="flex items-center gap-1">
                          {[
                            { icon: Bold,   value: 'bold',   label: 'Bold'   },
                            { icon: Italic, value: 'italic', label: 'Italic' },
                          ].map(({ icon: Icon, value, label }) => (
                            <button key={value}
                              onClick={() => {
                                const cur = selected.fontStyle ?? 'normal'
                                const has = cur.includes(value)
                                const parts = cur.split(' ').filter(Boolean).filter((p) => p !== 'normal')
                                const next = has ? parts.filter((p) => p !== value) : [...parts, value]
                                onChange({ fontStyle: next.length ? next.join(' ') : 'normal' })
                              }}
                              title={label}
                              className={cn('h-7 w-7 rounded-lg border flex items-center justify-center transition-colors',
                                (selected.fontStyle ?? '').includes(value)
                                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[#040408]'
                                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-default)]')}
                              style={{ borderColor: (selected.fontStyle ?? '').includes(value) ? undefined : 'var(--border-subtle)' }}>
                              <Icon className="h-3 w-3" />
                            </button>
                          ))}

                          <div className="flex-1" />

                          {[
                            { icon: AlignLeft,   value: 'left'   },
                            { icon: AlignCenter, value: 'center' },
                            { icon: AlignRight,  value: 'right'  },
                          ].map(({ icon: Icon, value }) => (
                            <button key={value}
                              onClick={() => onChange({ align: value as DesignElement['align'] })}
                              className={cn('h-7 w-7 rounded-lg border flex items-center justify-center transition-colors',
                                (selected.align ?? 'left') === value
                                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[#040408]'
                                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-default)]')}
                              style={{ borderColor: (selected.align ?? 'left') === value ? undefined : 'var(--border-subtle)' }}>
                              <Icon className="h-3 w-3" />
                            </button>
                          ))}
                        </div>

                        {/* Line height + letter spacing */}
                        <div className="grid grid-cols-2 gap-1.5">
                          <NumInput label="Line height" value={selected.lineHeight ?? 1.25} min={0.5} max={4} step={0.05}
                            onChange={(v) => onChange({ lineHeight: v })} />
                          <NumInput label="Spacing" value={selected.letterSpacing ?? 0} min={-10} max={40} unit="px"
                            onChange={(v) => onChange({ letterSpacing: v })} />
                        </div>

                        <ColorInput label="Text color" value={selected.fill} onChange={(v) => onChange({ fill: v })} />
                      </div>
                    </LockedSection>

                    {/* Separator */}
                    <div className="h-px -mx-3" style={{ background: 'var(--border-subtle)' }} />

                    {/* Content */}
                    <LockedSection locked={textLocked}>
                      <div className="space-y-1">
                        <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{t('ed_content')}</p>
                        <textarea
                          value={selected.text ?? ''}
                          onChange={(e) => onChange({ text: e.target.value })}
                          rows={4}
                          className="w-full rounded-lg px-2.5 py-2 text-xs text-[var(--text-primary)] resize-none focus:outline-none leading-relaxed transition-colors"
                          style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}
                          onFocus={(e) => { e.currentTarget.style.borderColor = 'rgba(var(--accent-rgb),0.4)' }}
                          onBlur={(e) => { e.currentTarget.style.borderColor = 'var(--border-subtle)' }}
                        />
                      </div>
                    </LockedSection>
                  </div>
                )}

                {/* ══ IMAGE TAB ══════════════════════════════════════════ */}
                {activeTab === 'image' && selected.type === 'image' && (
                  <div className="space-y-4">
                    {/* Replace */}
                    <LockedSection locked={imageLocked}>
                      <div className="space-y-2">
                        <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{t('ed_image')}</p>
                        <button onClick={onReplaceImage}
                          className="w-full h-8 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors"
                          style={{ background: 'var(--bg-3)', border: '1px solid var(--border-default)' }}
                          onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--border-active)' }}
                          onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-default)' }}>
                          <ImageIcon className="h-3 w-3" />
                          {t('ed_replace_image')}
                        </button>
                      </div>
                    </LockedSection>

                    {/* Separator */}
                    <div className="h-px -mx-3" style={{ background: 'var(--border-subtle)' }} />

                    {/* Colour adjustments */}
                    <LockedSection locked={colorLocked}>
                      <div className="space-y-2">
                        <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{t('ed_adjustments')}</p>
                        <Slider label={t('ed_brightness')} value={selected.brightness ?? 0} min={-100} max={100} unit="" onChange={(v) => onChange({ brightness: v })} />
                        <Slider label={t('ed_contrast')}   value={selected.contrast   ?? 0} min={-100} max={100} unit="" onChange={(v) => onChange({ contrast: v })} />
                        <Slider label={t('ed_saturation')} value={selected.saturation ?? 0} min={-100} max={100} unit="" onChange={(v) => onChange({ saturation: v })} />
                        <Slider label={t('ed_hue')}        value={selected.hue        ?? 0} min={0}    max={359} unit="°" onChange={(v) => onChange({ hue: v })} />
                        <Slider label={t('ed_blur')}       value={selected.blur       ?? 0} min={0}    max={40}  unit="px" onChange={(v) => onChange({ blur: v })} />
                        <Toggle label={t('ed_grayscale')} value={!!selected.grayscale} onChange={(v) => onChange({ grayscale: v })} />
                        <button onClick={() => onChange({ brightness: 0, contrast: 0, saturation: 0, hue: 0, blur: 0, grayscale: false })}
                          className="w-full h-7 rounded-lg text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors"
                          style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}>
                          <RotateCcw className="h-3 w-3" />
                          {t('ed_reset_adjust')}
                        </button>
                      </div>
                    </LockedSection>
                  </div>
                )}

                {/* ══ MASK TAB (all element types) ═══════════════════════ */}
                {activeTab === 'mask' && (
                  <div className="space-y-4">
                    {/* Clip shape */}
                    <LockedSection locked={colorLocked}>
                      <Segmented label={t('ed_mask')} value={selected.maskShape ?? 'none'}
                        onChange={(v) => onChange({ maskShape: v as DesignElement['maskShape'] })}
                        options={[
                          { value: 'none',    label: t('ed_mask_none')    },
                          { value: 'circle',  label: t('ed_mask_circle')  },
                          { value: 'rounded', label: t('ed_mask_rounded') },
                        ]} />
                    </LockedSection>

                    {/* Separator */}
                    <div className="h-px -mx-3" style={{ background: 'var(--border-subtle)' }} />

                    {/* Painted layer mask */}
                    <LockedSection locked={colorLocked}>
                      <div className="space-y-2">
                        <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-wide">{t('mask_title')}</p>
                        <button onClick={onEditMask}
                          className="w-full h-8 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors"
                          style={{ background: 'var(--bg-3)', border: '1px solid var(--border-default)' }}
                          onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--border-active)' }}
                          onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-default)' }}>
                          <SquareDashed className="h-3.5 w-3.5" />
                          {t('mask_edit')}
                        </button>
                        <Slider label={t('mask_feather')} value={selected.mask?.feather ?? 0} min={0} max={100} unit="px"
                          onChange={(v) => onChange({ mask: { ...selected.mask, feather: v } })} />
                        <Slider label={t('mask_density')} value={selected.mask?.density ?? 100} min={0} max={100} unit="%"
                          onChange={(v) => onChange({ mask: { ...selected.mask, density: v } })} />
                        <Toggle label={t('mask_invert')} value={!!selected.mask?.invert}
                          onChange={(v) => onChange({ mask: { ...selected.mask, invert: v } })} />
                        {(selected.mask?.bitmap || selected.mask?.invert) && (
                          <button onClick={() => onChange({ mask: undefined })}
                            className="w-full h-7 rounded-lg text-[10px] text-[var(--text-muted)] hover:text-red-400 flex items-center justify-center gap-1.5 transition-colors"
                            style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}>
                            <Trash2 className="h-3 w-3" />
                            {t('mask_remove')}
                          </button>
                        )}
                      </div>
                    </LockedSection>
                  </div>
                )}

              </motion.div>
            </AnimatePresence>
          </div>
        </>
      )}
    </div>
  )
}
