'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

export type ContextMenuItem =
  | {
      type:      'action'
      label:     string
      icon?:     React.ReactNode
      shortcut?: string
      onClick:   () => void
      danger?:   boolean
      disabled?: boolean
    }
  | { type: 'divider' }

interface ContextMenuProps {
  x:       number
  y:       number
  items:   ContextMenuItem[]
  onClose: () => void
}

export function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [onClose])

  const actionCount  = items.filter((i) => i.type === 'action').length
  const dividerCount = items.filter((i) => i.type === 'divider').length
  const estimatedH   = actionCount * 30 + dividerCount * 9 + 12
  const menuW        = 192
  const vw = typeof window !== 'undefined' ? window.innerWidth  : 1200
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const left = Math.min(x, vw - menuW - 8)
  const top  = Math.min(y, vh - estimatedH - 8)

  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      ref={ref}
      className="fixed z-[9999] bg-[var(--bg-2)] border border-[var(--border-default)] rounded-xl shadow-2xl py-1.5 overflow-hidden animate-in fade-in zoom-in-95 duration-100"
      style={{ left, top, minWidth: menuW }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.map((item, i) =>
        item.type === 'divider' ? (
          <div key={i} className="h-px bg-[var(--border-subtle)] my-1 mx-2" />
        ) : (
          <button
            key={i}
            disabled={item.disabled}
            onClick={() => {
              if (!item.disabled) {
                item.onClick()
                onClose()
              }
            }}
            className={cn(
              'w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-left transition-colors',
              item.disabled
                ? 'opacity-35 cursor-not-allowed'
                : item.danger
                  ? 'text-red-400 hover:bg-red-500/10 hover:text-red-300'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-3)] hover:text-[var(--text-primary)]'
            )}
          >
            {item.icon && (
              <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0 opacity-70">
                {item.icon}
              </span>
            )}
            <span className="flex-1">{item.label}</span>
            {item.shortcut && (
              <span className="text-[var(--text-muted)] text-[10px] font-mono ml-3 shrink-0">
                {item.shortcut}
              </span>
            )}
          </button>
        )
      )}
    </div>,
    document.body
  )
}
