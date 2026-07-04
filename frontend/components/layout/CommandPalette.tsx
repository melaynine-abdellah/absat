'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, CornerDownLeft, ArrowUp, ArrowDown } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

export interface CommandTarget {
  href:  string
  label: string
  hint?: string
  icon:  React.ComponentType<{ className?: string; style?: React.CSSProperties }>
}

interface CommandPaletteProps {
  open:     boolean
  onClose:  () => void
  targets:  CommandTarget[]
}

/**
 * ⌘K / Ctrl-K command palette. Fuzzy-ish filtering over the role-scoped nav
 * targets, full keyboard control (↑ ↓ Enter Esc), follows document direction.
 */
export function CommandPalette({ open, onClose, targets }: CommandPaletteProps) {
  const router = useRouter()
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return targets
    return targets.filter((tgt) =>
      tgt.label.toLowerCase().includes(q) || tgt.hint?.toLowerCase().includes(q),
    )
  }, [query, targets])

  // Reset on open
  useEffect(() => {
    if (open) {
      setQuery('')
      setActive(0)
      // focus after the enter animation begins
      const id = requestAnimationFrame(() => inputRef.current?.focus())
      return () => cancelAnimationFrame(id)
    }
  }, [open])

  useEffect(() => { setActive(0) }, [query])

  function commit(href: string) {
    onClose()
    router.push(href)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const tgt = results[active]
      if (tgt) commit(tgt.href)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
  }

  // Keep the active row in view
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [active])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[120] flex items-start justify-center px-4 pt-[12vh]"
          style={{ background: 'var(--overlay-bg)', backdropFilter: 'blur(10px)' }}
          onClick={onClose}
          aria-hidden="true"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('cmd_title')}
            initial={{ opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={onKeyDown}
            className="w-full max-w-xl overflow-hidden rounded-2xl"
            style={{
              background: 'var(--popover)',
              border: '1px solid var(--border-default)',
              boxShadow: 'var(--shadow-xl)',
            }}
          >
            {/* Search row */}
            <div
              className="flex items-center gap-3 px-4"
              style={{ height: 60, borderBottom: '1px solid var(--border-subtle)' }}
            >
              <Search className="h-5 w-5 shrink-0" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('cmd_placeholder')}
                aria-label={t('cmd_placeholder')}
                className="flex-1 bg-transparent text-[15px] outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
              <kbd
                className="hidden sm:inline-flex items-center rounded-md px-2 py-1 text-[11px] font-semibold"
                style={{ border: '1px solid var(--border-default)', color: 'var(--text-muted)' }}
              >
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div ref={listRef} className="max-h-[44vh] overflow-y-auto scroll-thin p-2">
              {results.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                  {t('cmd_empty')}
                </div>
              ) : (
                results.map((tgt, idx) => {
                  const Icon = tgt.icon
                  return (
                    <button
                      key={tgt.href}
                      data-idx={idx}
                      role="option"
                      aria-selected={idx === active}
                      className="cmdk-item"
                      onMouseMove={() => setActive(idx)}
                      onClick={() => commit(tgt.href)}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                      <span className="flex-1 text-start truncate" style={{ color: 'inherit' }}>{tgt.label}</span>
                      {idx === active && (
                        <CornerDownLeft className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                      )}
                    </button>
                  )
                })
              )}
            </div>

            {/* Footer hint */}
            <div
              className="flex items-center gap-4 px-4 py-2.5 text-[11px]"
              style={{ borderTop: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }}
            >
              <span className="inline-flex items-center gap-1"><ArrowUp className="h-3 w-3" /><ArrowDown className="h-3 w-3" /> {t('rail_menu')}</span>
              <span className="inline-flex items-center gap-1"><CornerDownLeft className="h-3 w-3" /> ↵</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
