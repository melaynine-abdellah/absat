'use client'

import { motion } from 'framer-motion'
import { ShieldCheck, Pencil, Palette } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

interface RoleBreakdownPanelProps {
  roles: { admin: number; editor: number; designer: number }
}

const ROLE_META = [
  { key: 'admin',    label: 'Admin',    icon: ShieldCheck, color: 'var(--accent)',  bg: 'var(--accent-dim)' },
  { key: 'editor',   label: 'Editor',   icon: Pencil,      color: 'var(--text-secondary)',        bg: 'rgba(var(--fg-rgb),0.12)' },
  { key: 'designer', label: 'Designer', icon: Palette,     color: 'var(--text-muted)',        bg: 'rgba(var(--fg-rgb),0.12)' },
] as const

export function RoleBreakdownPanel({ roles }: RoleBreakdownPanelProps) {
  const { t } = useTranslation()
  const total = roles.admin + roles.editor + roles.designer || 1

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.25 }}
      className="h-full flex flex-col"
    >
      <h3 className="text-sm font-bold text-[var(--text-primary)] mb-4">{t('adm_ov_breakdown')}</h3>

      <div className="grid grid-cols-1 gap-3 flex-1">
        {ROLE_META.map(({ key, label, icon: Icon, color, bg }) => {
          const value = roles[key]
          const pct = Math.round((value / total) * 100)
          return (
            <div
              key={key}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-3)] p-3.5 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{ background: bg, color }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-semibold text-[var(--text-primary)]">{label}</span>
                </div>
                <span className="text-lg font-black tabular-nums text-[var(--text-primary)]">
                  {value.toLocaleString()}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--bg-1)] overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </motion.div>
  )
}
