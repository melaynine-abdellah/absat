'use client'

import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  LogIn, Layers, ImageIcon, FolderOpen, Mic2, Languages, Video, Settings,
  Send, CheckCircle2, XCircle, Play, Search,
} from 'lucide-react'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { formatRelative } from '@/lib/utils'
import { useTranslation, type DictKey } from '@/lib/i18n'

interface ActivityItem {
  id:          number
  user?:       { full_name: string; role: string }
  action:      string
  description: string
  created_at:  string
}

const ACTION_META: Record<string, { icon: React.ComponentType<{ className?: string }>; color: string; bg: string }> = {
  login:                    { icon: LogIn,        color: 'text-[var(--accent)]', bg: 'bg-[var(--accent-dim)]' },
  template_created:         { icon: Layers,       color: 'text-[var(--accent)]', bg: 'bg-[var(--accent-dim)]' },
  template_create:          { icon: Layers,       color: 'text-[var(--accent)]', bg: 'bg-[var(--accent-dim)]' },
  template_updated:         { icon: Layers,       color: 'text-[var(--accent)]',      bg: 'bg-[var(--accent-dim)]' },
  template_update:          { icon: Layers,       color: 'text-[var(--accent)]',      bg: 'bg-[var(--accent-dim)]' },
  template_publish_request: { icon: Send,         color: 'text-orange-400',      bg: 'bg-orange-400/10' },
  template_approved:        { icon: CheckCircle2, color: 'text-[var(--text-primary)]',       bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  template_rejected:        { icon: XCircle,      color: 'text-red-400',         bg: 'bg-red-400/10' },
  template_use:             { icon: Play,         color: 'text-[var(--text-secondary)]',        bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  asset_uploaded:           { icon: ImageIcon,    color: 'text-[var(--text-secondary)]',        bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  asset_upload:             { icon: ImageIcon,    color: 'text-[var(--text-secondary)]',        bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  project_created:          { icon: FolderOpen,   color: 'text-[var(--text-primary)]',       bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  project_create:           { icon: FolderOpen,   color: 'text-[var(--text-primary)]',       bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  transcription_started:    { icon: Mic2,         color: 'text-[var(--text-secondary)]',      bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  transcription_start:      { icon: Mic2,         color: 'text-[var(--text-secondary)]',      bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  translation_started:      { icon: Languages,    color: 'text-[var(--text-secondary)]',      bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  translation_start:        { icon: Languages,    color: 'text-[var(--text-secondary)]',      bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  video_export:             { icon: Video,        color: 'text-[var(--text-secondary)]',        bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
}

const ACTION_STATUS: Record<string, { variant: BadgeVariant; key: DictKey }> = {
  template_publish_request: { variant: 'gold',  key: 'adm_act_status_pending' },
  template_rejected:        { variant: 'red',   key: 'adm_act_status_failed' },
  transcription_started:    { variant: 'gold',  key: 'adm_act_status_pending' },
  transcription_start:      { variant: 'gold',  key: 'adm_act_status_pending' },
  translation_started:      { variant: 'gold',  key: 'adm_act_status_pending' },
  translation_start:        { variant: 'gold',  key: 'adm_act_status_pending' },
}
const DEFAULT_STATUS = { variant: 'green' as BadgeVariant, key: 'adm_act_status_success' as DictKey }

function getMeta(action: string) {
  return ACTION_META[action] ?? { icon: Settings, color: 'text-[var(--text-muted)]', bg: 'bg-[var(--bg-4)]' }
}
function initials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
}

export function RecentActivityTable({ items }: { items: ActivityItem[] }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    if (!query) return items
    const q = query.toLowerCase()
    return items.filter(
      (i) =>
        i.description.toLowerCase().includes(q) ||
        i.action.toLowerCase().includes(q) ||
        (i.user?.full_name.toLowerCase().includes(q) ?? false)
    )
  }, [items, query])

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.35 }}
      className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-2)] overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <h3 className="text-sm font-bold text-[var(--text-primary)]">{t('adm_recent_act')}</h3>
        <div className="relative">
          <Search className="absolute start-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('adm_ov_search_act')}
            className="input-base h-8 ps-8 text-xs w-44"
          />
        </div>
      </div>

      <div className="max-h-[22rem] overflow-y-auto scroll-thin">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-[var(--bg-3)] z-10">
            <tr className="border-y border-[var(--border-subtle)]">
              <th className="text-start font-semibold text-[var(--text-muted)] px-5 py-2.5">{t('adm_ov_col_actor')}</th>
              <th className="text-start font-semibold text-[var(--text-muted)] px-2 py-2.5">{t('adm_ov_col_action')}</th>
              <th className="text-start font-semibold text-[var(--text-muted)] px-2 py-2.5 whitespace-nowrap">{t('adm_ov_col_when')}</th>
              <th className="text-end font-semibold text-[var(--text-muted)] px-5 py-2.5">{t('adm_ov_col_status')}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={4} className="text-center text-[var(--text-muted)] py-10">{t('no_activity')}</td>
              </tr>
            )}
            {filtered.map((item) => {
              const meta = getMeta(item.action)
              const Icon = meta.icon
              const status = ACTION_STATUS[item.action] ?? DEFAULT_STATUS
              return (
                <tr key={item.id} className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-3)] transition-colors">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-[var(--bg-4)] text-[var(--text-secondary)] flex items-center justify-center text-[10px] font-bold shrink-0">
                        {item.user ? initials(item.user.full_name) : '—'}
                      </div>
                      <span className="font-medium text-[var(--text-primary)] truncate max-w-[10rem]">
                        {item.user?.full_name ?? '—'}
                      </span>
                    </div>
                  </td>
                  <td className="px-2 py-3">
                    <div className="flex items-center gap-2">
                      <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${meta.bg}`}>
                        <Icon className={`h-3 w-3 ${meta.color}`} />
                      </div>
                      <span dir="auto" style={{ unicodeBidi: 'plaintext' }} className="text-[var(--text-secondary)] truncate max-w-[16rem]">
                        {item.description}
                      </span>
                    </div>
                  </td>
                  <td className="px-2 py-3 text-[var(--text-muted)] whitespace-nowrap">{formatRelative(item.created_at)}</td>
                  <td className="px-5 py-3 text-end">
                    <Badge variant={status.variant} className="text-[10px]">{t(status.key)}</Badge>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </motion.div>
  )
}
