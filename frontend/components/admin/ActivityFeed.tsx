'use client'

import { motion } from 'framer-motion'
import { formatRelative } from '@/lib/utils'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import {
  LogIn, Layers, ImageIcon, FolderOpen, Mic2, Languages, Video, Settings,
  CheckCircle2, XCircle, Send, Play,
} from 'lucide-react'
import { useTranslation, type DictKey } from '@/lib/i18n'

interface ActivityItem {
  id:          number
  user?:       { full_name: string; role: string }
  action:      string
  description: string
  created_at:  string
}

interface ActivityFeedProps {
  items:    ActivityItem[]
  loading?: boolean
}

const ACTION_META: Record<string, { icon: React.ComponentType<{className?:string}>; color: string; bg: string }> = {
  login:                    { icon: LogIn,         color: 'text-[var(--accent)]', bg: 'bg-[var(--accent-dim)]' },
  template_created:         { icon: Layers,        color: 'text-[var(--accent)]', bg: 'bg-[var(--accent-dim)]' },
  template_create:          { icon: Layers,        color: 'text-[var(--accent)]', bg: 'bg-[var(--accent-dim)]' },
  template_updated:         { icon: Layers,        color: 'text-[var(--accent)]',      bg: 'bg-[var(--accent-dim)]' },
  template_update:          { icon: Layers,        color: 'text-[var(--accent)]',      bg: 'bg-[var(--accent-dim)]' },
  template_publish_request: { icon: Send,          color: 'text-orange-400',      bg: 'bg-orange-400/10' },
  template_approved:        { icon: CheckCircle2,  color: 'text-[var(--text-primary)]',       bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  template_rejected:        { icon: XCircle,       color: 'text-red-400',         bg: 'bg-red-400/10' },
  template_use:             { icon: Play,          color: 'text-[var(--text-secondary)]',        bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  asset_uploaded:           { icon: ImageIcon,     color: 'text-[var(--text-secondary)]',        bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  asset_upload:             { icon: ImageIcon,     color: 'text-[var(--text-secondary)]',        bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  project_created:          { icon: FolderOpen,    color: 'text-[var(--text-primary)]',       bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  project_create:           { icon: FolderOpen,    color: 'text-[var(--text-primary)]',       bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  transcription_started:    { icon: Mic2,          color: 'text-[var(--text-secondary)]',      bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  transcription_start:      { icon: Mic2,          color: 'text-[var(--text-secondary)]',      bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  translation_started:      { icon: Languages,     color: 'text-[var(--text-secondary)]',      bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  translation_start:        { icon: Languages,     color: 'text-[var(--text-secondary)]',      bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  video_export:             { icon: Video,         color: 'text-[var(--text-secondary)]',        bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
}

function getActionMeta(action: string) {
  return ACTION_META[action] ?? { icon: Settings, color: 'text-[var(--text-muted)]', bg: 'bg-[var(--bg-4)]' }
}

type ActionStatus = 'success' | 'info' | 'pending' | 'failed'

const ACTION_STATUS: Record<string, ActionStatus> = {
  template_created:         'success',
  template_create:          'success',
  template_updated:         'success',
  template_update:          'success',
  template_publish_request: 'pending',
  template_approved:        'success',
  template_rejected:        'failed',
  template_use:             'success',
  asset_uploaded:           'success',
  asset_upload:             'success',
  project_created:          'success',
  project_create:           'success',
  transcription_started:    'pending',
  transcription_start:      'pending',
  translation_started:      'pending',
  translation_start:        'pending',
  video_export:             'success',
}

const STATUS_BADGE: Record<ActionStatus, { variant: BadgeVariant; key: DictKey }> = {
  success: { variant: 'green', key: 'adm_act_status_success' },
  info:    { variant: 'blue',  key: 'adm_act_status_info' },
  pending: { variant: 'gold',  key: 'adm_act_status_pending' },
  failed:  { variant: 'red',   key: 'adm_act_status_failed' },
}

function getActionStatus(action: string): ActionStatus {
  return ACTION_STATUS[action] ?? 'info'
}

function initials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
}

const containerVariants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.05 } },
}
const itemVariants = {
  hidden:  { opacity: 0, x: -12 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.25, ease: [0.4,0,0.2,1] } },
}

export function ActivityFeed({ items, loading }: ActivityFeedProps) {
  const { t } = useTranslation()

  if (loading) {
    return (
      <div className="space-y-3 p-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-start gap-3">
            <div className="skeleton h-8 w-8 rounded-full shrink-0" />
            <div className="flex-1 space-y-1.5">
              <div className="skeleton h-3 w-3/4 rounded" />
              <div className="skeleton h-2.5 w-1/2 rounded" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (!items.length) {
    return (
      <p className="text-sm text-[var(--text-muted)] text-center py-10">
        {t('no_activity')}
      </p>
    )
  }

  return (
    <ScrollArea className="h-full">
      <motion.ul
        className="space-y-0.5 p-2"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {items.map((item) => {
          const meta = getActionMeta(item.action)
          const Icon = meta.icon
          const status = STATUS_BADGE[getActionStatus(item.action)]
          return (
            <motion.li
              key={item.id}
              variants={itemVariants}
              className="flex items-start gap-3 p-3 rounded-xl hover:bg-[var(--bg-3)] transition-colors group"
            >
              {/* Action icon */}
              <div className={`mt-0.5 w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${meta.bg}`}>
                <Icon className={`h-3.5 w-3.5 ${meta.color}`} />
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  {item.user && (
                    <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {item.user.full_name}
                    </span>
                  )}
                  <span className="text-xs text-[var(--text-muted)] shrink-0 ms-auto">
                    {formatRelative(item.created_at)}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <p dir="auto" style={{ unicodeBidi: 'plaintext' }} className="text-xs text-[var(--text-muted)] leading-relaxed flex-1 min-w-0 truncate">
                    {item.description}
                  </p>
                  <Badge variant={status.variant} className="text-[10px] shrink-0">{t(status.key)}</Badge>
                </div>
              </div>
            </motion.li>
          )
        })}
      </motion.ul>
    </ScrollArea>
  )
}
