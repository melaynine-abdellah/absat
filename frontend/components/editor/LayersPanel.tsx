'use client'

import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Eye, EyeOff, Lock, Unlock, Trash2, ChevronUp, ChevronDown,
  Type, Square, Circle, ImageIcon, Minus, Layers, Copy,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import { ContextMenu, type ContextMenuItem } from '@/components/ui/ContextMenu'
import type { DesignElement } from './DesignCanvas'

interface LayersPanelProps {
  elements:   DesignElement[]
  selectedId: string | null
  onSelect:   (id: string | null) => void
  onChange:   (elements: DesignElement[]) => void
}

type CtxState = { x: number; y: number; id: string } | null

const TYPE_ICON: Record<DesignElement['type'], React.ComponentType<{ className?: string }>> = {
  text:   Type,
  rect:   Square,
  circle: Circle,
  image:  ImageIcon,
  line:   Minus,
}

const TYPE_COLOR: Record<DesignElement['type'], string> = {
  text:   'text-blue-400',
  rect:   'text-[var(--accent)]',
  circle: 'text-purple-400',
  image:  'text-green-400',
  line:   'text-orange-400',
}

function layerLabel(el: DesignElement): string {
  if (el.name) return el.name
  if (el.type === 'text') return (el.text ?? 'Text').slice(0, 24)
  if (el.type === 'image') return 'Image'
  return el.type.charAt(0).toUpperCase() + el.type.slice(1)
}

export function LayersPanel({ elements, selectedId, onSelect, onChange }: LayersPanelProps) {
  const { t } = useTranslation()
  const [renamingId,  setRenamingId]  = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [ctx,         setCtx]         = useState<CtxState>(null)
  const renameRef = useRef<HTMLInputElement>(null)

  const reversed = [...elements].reverse()

  function toggleVisibility(id: string) {
    onChange(elements.map((el) => el.id === id ? { ...el, visible: el.visible === false ? true : false } : el))
  }

  function toggleLock(id: string) {
    onChange(elements.map((el) => el.id === id ? { ...el, locked: !el.locked } : el))
  }

  function deleteLayer(id: string) {
    onChange(elements.filter((el) => el.id !== id))
    if (selectedId === id) onSelect(null)
  }

  function duplicateLayer(id: string) {
    const src = elements.find((el) => el.id === id)
    if (!src) return
    const copy: DesignElement = { ...src, id: `${src.type}-${Date.now()}`, x: src.x + 20, y: src.y + 20 }
    onChange([...elements, copy])
    onSelect(copy.id)
  }

  function moveUp(id: string) {
    const idx = elements.findIndex((el) => el.id === id)
    if (idx >= elements.length - 1) return
    const next = [...elements]
    ;[next[idx], next[idx + 1]] = [next[idx + 1], next[idx]]
    onChange(next)
  }

  function moveDown(id: string) {
    const idx = elements.findIndex((el) => el.id === id)
    if (idx <= 0) return
    const next = [...elements]
    ;[next[idx], next[idx - 1]] = [next[idx - 1], next[idx]]
    onChange(next)
  }

  function startRename(id: string, currentLabel: string) {
    onSelect(id)
    setRenamingId(id)
    setRenameValue(currentLabel)
  }

  function commitRename(id: string) {
    const trimmed = renameValue.trim()
    onChange(elements.map((el) => el.id === id ? { ...el, name: trimmed || layerLabel(el) } : el))
    setRenamingId(null)
  }

  function buildItems(id: string): ContextMenuItem[] {
    const el = elements.find((e) => e.id === id)
    if (!el) return []
    const idx      = elements.findIndex((e) => e.id === id)
    const isTop    = idx === elements.length - 1
    const isBottom = idx === 0
    return [
      {
        type: 'action', label: t('ctx_rename'),
        icon: <Type className="h-3.5 w-3.5" />,
        onClick: () => startRename(id, layerLabel(el)),
      },
      {
        type: 'action', label: t('ctx_duplicate'),
        icon: <Copy className="h-3.5 w-3.5" />, shortcut: '⌘D',
        onClick: () => duplicateLayer(id),
      },
      { type: 'divider' },
      {
        type: 'action', label: t('ed_move_up'),
        icon: <ChevronUp className="h-3.5 w-3.5" />, disabled: isTop,
        onClick: () => moveUp(id),
      },
      {
        type: 'action', label: t('ed_move_down'),
        icon: <ChevronDown className="h-3.5 w-3.5" />, disabled: isBottom,
        onClick: () => moveDown(id),
      },
      { type: 'divider' },
      {
        type: 'action',
        label: el.locked ? t('ed_unlock_layer') : t('ed_lock_layer'),
        icon: el.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />,
        onClick: () => toggleLock(id),
      },
      {
        type: 'action',
        label: el.visible === false ? t('ed_show_layer') : t('ed_hide_layer'),
        icon: el.visible === false ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />,
        onClick: () => toggleVisibility(id),
      },
      { type: 'divider' },
      {
        type: 'action', label: t('ctx_delete'),
        icon: <Trash2 className="h-3.5 w-3.5" />, danger: true,
        onClick: () => deleteLayer(id),
      },
    ]
  }

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg-1)' }}>
      {/* Header */}
      <div
        className="px-3.5 py-2.5 flex items-center gap-2 shrink-0"
        style={{ borderBottom: '1px solid var(--border-subtle)' }}
      >
        <Layers className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <p className="editor-section-label flex-1">{t('ed_layers')}</p>
        <span
          className="text-[9px] tabular-nums font-mono px-1.5 py-0.5 rounded-md text-[var(--text-muted)]"
          style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}
        >
          {elements.length}
        </span>
      </div>

      {elements.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-2 px-4 text-center">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ background: 'var(--bg-3)', border: '1px solid var(--border-subtle)' }}
          >
            <Layers className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">{t('ed_no_layers')}</p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto scroll-thin">
          <AnimatePresence>
            {reversed.map((el) => {
              const Icon       = TYPE_ICON[el.type] ?? Square
              const color      = TYPE_COLOR[el.type]
              const isSelected = selectedId === el.id
              const isHidden   = el.visible === false
              const isLocked   = el.locked === true
              const isRenaming = renamingId === el.id

              return (
                <motion.div
                  key={el.id}
                  layout
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -6 }}
                  transition={{ duration: 0.1 }}
                  className={cn(
                    'group relative flex items-center gap-1.5 px-2.5 py-1.5 cursor-pointer transition-all',
                    isSelected
                      ? 'border-l-2 border-l-[var(--accent)]'
                      : 'border-l-2 border-l-transparent hover:border-l-[var(--border-active)]',
                    isHidden && !isRenaming && 'opacity-35',
                  )}
                  style={{
                    background: isSelected ? 'rgba(var(--accent-rgb),0.06)' : undefined,
                    borderBottom: '1px solid var(--border-subtle)',
                  }}
                  onClick={() => { if (isRenaming) return; onSelect(isSelected ? null : el.id) }}
                  onDoubleClick={(e) => { e.stopPropagation(); if (isRenaming) return; startRename(el.id, layerLabel(el)) }}
                  onContextMenu={(e) => {
                    e.preventDefault(); e.stopPropagation()
                    onSelect(el.id)
                    setCtx({ x: e.clientX, y: e.clientY, id: el.id })
                  }}
                >
                  {/* Type icon */}
                  <Icon className={cn('h-3 w-3 shrink-0', color)} />

                  {/* Label */}
                  {isRenaming ? (
                    <input
                      ref={renameRef}
                      autoFocus
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={() => commitRename(el.id)}
                      onKeyDown={(e) => {
                        e.stopPropagation()
                        if (e.key === 'Enter')  { e.preventDefault(); commitRename(el.id) }
                        if (e.key === 'Escape') { e.preventDefault(); setRenamingId(null) }
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 min-w-0 text-[11px] px-1.5 py-0.5 rounded focus:outline-none text-[var(--text-primary)]"
                      style={{
                        background: 'var(--bg-0)',
                        border: '1px solid rgba(var(--accent-rgb),0.5)',
                      }}
                    />
                  ) : (
                    <span
                      className={cn(
                        'flex-1 min-w-0 text-[11px] truncate select-none',
                        isSelected
                          ? 'text-[var(--text-primary)] font-medium'
                          : 'text-[var(--text-secondary)]'
                      )}
                      title={t('lp_rename_hint')}
                    >
                      {layerLabel(el)}
                    </span>
                  )}

                  {/* Action buttons — on hover/selected */}
                  {!isRenaming && (
                    <div className={cn(
                      'flex items-center gap-0.5 transition-opacity shrink-0',
                      isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    )}>
                      <button
                        onClick={(e) => { e.stopPropagation(); moveUp(el.id) }}
                        className="h-5 w-5 flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-4)] transition-colors"
                        title={t('ed_move_up')}
                      >
                        <ChevronUp className="h-3 w-3" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); moveDown(el.id) }}
                        className="h-5 w-5 flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-4)] transition-colors"
                        title={t('ed_move_down')}
                      >
                        <ChevronDown className="h-3 w-3" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleVisibility(el.id) }}
                        className="h-5 w-5 flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-4)] transition-colors"
                        title={isHidden ? t('ed_show_layer') : t('ed_hide_layer')}
                      >
                        {isHidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleLock(el.id) }}
                        className="h-5 w-5 flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-4)] transition-colors"
                        title={isLocked ? t('ed_unlock_layer') : t('ed_lock_layer')}
                      >
                        {isLocked
                          ? <Lock className="h-3 w-3 text-[var(--accent)]" />
                          : <Unlock className="h-3 w-3" />}
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteLayer(el.id) }}
                        className="h-5 w-5 flex items-center justify-center rounded text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        title={t('ed_del_layer')}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}

      {ctx && (
        <ContextMenu
          x={ctx.x}
          y={ctx.y}
          items={buildItems(ctx.id)}
          onClose={() => setCtx(null)}
        />
      )}
    </div>
  )
}
