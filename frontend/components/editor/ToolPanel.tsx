'use client'

import { motion } from 'framer-motion'
import {
  MousePointer2, Type, ImageIcon, Square, Circle,
  Minus, Trash2, Copy,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

export type Tool = 'select' | 'text' | 'image' | 'rect' | 'circle' | 'line'

interface ToolPanelProps {
  activeTool:    Tool
  onToolChange:  (tool: Tool) => void
  onDelete?:     () => void
  onDuplicate?:  () => void
  onFlip?:       () => void
  hasSelection?: boolean
}

/* ─── Tooltip ────────────────────────────────────────────────────────────── */
function Tip({ label, shortcut }: { label: string; shortcut: string }) {
  return (
    <div
      className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 -translate-y-1/2 z-50
                 opacity-0 group-hover:opacity-100 transition-opacity duration-100
                 flex items-center gap-2 whitespace-nowrap
                 px-2.5 py-1.5 rounded-lg text-[11px] font-medium
                 text-[var(--text-primary)] shadow-xl"
      style={{
        background: 'var(--bg-3)',
        border: '1px solid var(--border-default)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
      }}
    >
      {label}
      <kbd className="font-mono text-[10px] text-[var(--text-muted)] bg-[var(--bg-4)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)]">
        {shortcut}
      </kbd>
    </div>
  )
}

/* ─── Tool button ────────────────────────────────────────────────────────── */
function ToolBtn({
  active, onClick, title, shortcut,
  icon: Icon, danger,
}: {
  active?: boolean
  onClick: () => void
  title: string
  shortcut: string
  icon: React.ComponentType<{ className?: string }>
  danger?: boolean
}) {
  return (
    <div className="relative group w-full">
      <button
        onClick={onClick}
        className={cn(
          'tool-btn',
          active   && 'active',
          !active && !danger && '',
          danger  && 'hover:text-red-400 hover:!bg-red-500/10',
        )}
      >
        <Icon className="h-[14px] w-[14px]" />
      </button>
      <Tip label={title} shortcut={shortcut} />
    </div>
  )
}

/* ─── Divider ────────────────────────────────────────────────────────────── */
function Sep() {
  return <div className="w-5 h-px bg-[var(--border-subtle)] mx-auto my-1" />
}

export function ToolPanel({
  activeTool, onToolChange, onDelete, onDuplicate, hasSelection,
}: ToolPanelProps) {
  const { t } = useTranslation()

  const DRAW_TOOLS: Array<{ id: Tool; icon: React.ComponentType<{ className?: string }>; label: string; shortcut: string }> = [
    { id: 'select', icon: MousePointer2, label: t('ed_tool_select'),  shortcut: 'V' },
    { id: 'text',   icon: Type,          label: t('ed_tool_text'),    shortcut: 'T' },
    { id: 'rect',   icon: Square,        label: t('ed_tool_rect'),    shortcut: 'R' },
    { id: 'circle', icon: Circle,        label: t('ed_tool_ellipse'), shortcut: 'C' },
    { id: 'line',   icon: Minus,         label: t('ed_tool_line'),    shortcut: 'L' },
    { id: 'image',  icon: ImageIcon,     label: t('ed_tool_image'),   shortcut: 'I' },
  ]

  return (
    <motion.aside
      initial={{ x: -16, opacity: 0 }}
      animate={{ x: 0,   opacity: 1 }}
      transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
      className="flex flex-col items-center py-2.5 px-1.5 h-full w-12 shrink-0"
      style={{
        background: 'var(--bg-1)',
        borderRight: '1px solid var(--border-subtle)',
      }}
    >
      {/* Drawing tools */}
      <div className="flex flex-col items-center gap-0.5 w-full">
        {DRAW_TOOLS.map((tool) => (
          <ToolBtn
            key={tool.id}
            active={activeTool === tool.id}
            onClick={() => onToolChange(tool.id)}
            title={tool.label}
            shortcut={tool.shortcut}
            icon={tool.icon}
          />
        ))}
      </div>

      <div className="flex-1" />

      {/* Selection actions */}
      {hasSelection && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.15 }}
          className="flex flex-col items-center gap-0.5 w-full"
        >
          <Sep />
          {onDuplicate && (
            <ToolBtn
              onClick={onDuplicate}
              title={t('ed_duplicate')}
              shortcut="⌘D"
              icon={Copy}
            />
          )}
          {onDelete && (
            <ToolBtn
              onClick={onDelete}
              title={t('delete')}
              shortcut="⌫"
              icon={Trash2}
              danger
            />
          )}
        </motion.div>
      )}
    </motion.aside>
  )
}
