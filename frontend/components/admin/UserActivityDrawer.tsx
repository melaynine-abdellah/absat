'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X, User, Mail, Calendar, LogIn, LogOut, FileText,
  Upload, FolderPlus, FolderOpen, Mic, Languages,
  Video, UserPlus, UserCog, Sparkles, MessageSquare,
  Activity, ChevronDown, ChevronUp,
} from 'lucide-react'
import { adminApi } from '@/lib/api'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

interface UserInfo {
  id: number
  full_name: string
  email: string
  role: string
  is_active: boolean
  date_joined: string
}

interface ActivityItem {
  id: number
  action: string
  action_display: string
  description: string
  created_at: string
  ip_address?: string
}

interface Props {
  userId: number | null
  onClose: () => void
}

const ACTION_ICON: Record<string, React.ElementType> = {
  login:               LogIn,
  logout:              LogOut,
  template_create:     FileText,
  template_update:     FileText,
  asset_upload:        Upload,
  project_create:      FolderPlus,
  project_update:      FolderOpen,
  transcription_start: Mic,
  translation_start:   Languages,
  video_export:        Video,
  user_create:         UserPlus,
  user_update:         UserCog,
  editorial_suggest:   Sparkles,
  editorial_chat:      MessageSquare,
}

const ACTION_COLOR: Record<string, string> = {
  login:               'text-[var(--text-primary)]',
  logout:              'text-[var(--text-muted)]',
  template_create:     'text-[var(--text-secondary)]',
  template_update:     'text-[var(--text-secondary)]',
  asset_upload:        'text-[var(--text-secondary)]',
  project_create:      'text-[var(--accent)]',
  project_update:      'text-[var(--accent)]',
  transcription_start: 'text-[var(--text-secondary)]',
  translation_start:   'text-[var(--text-secondary)]',
  video_export:        'text-orange-400',
  user_create:         'text-[var(--text-primary)]',
  user_update:         'text-[var(--text-primary)]',
  editorial_suggest:   'text-[var(--accent)]',
  editorial_chat:      'text-[var(--accent)]',
}

const ROLE_VARIANT: Record<string, 'red' | 'blue' | 'purple'> = {
  admin: 'red', editor: 'blue', designer: 'purple',
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric',
  })
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

function groupByDate(items: ActivityItem[]) {
  const groups: Record<string, ActivityItem[]> = {}
  items.forEach((item) => {
    const key = new Date(item.created_at).toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'long', year: 'numeric',
    })
    if (!groups[key]) groups[key] = []
    groups[key].push(item)
  })
  return Object.entries(groups)
}

export function UserActivityDrawer({ userId, onClose }: Props) {
  const [user, setUser]         = useState<UserInfo | null>(null)
  const [items, setItems]       = useState<ActivityItem[]>([])
  const [total, setTotal]       = useState(0)
  const [days, setDays]         = useState(30)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Set<number>>(new Set())

  const load = useCallback(async (uid: number, d: number) => {
    setLoading(true)
    setError(null)
    try {
      const res = await adminApi.userActivity(uid, d)
      setUser(res.data.user)
      setItems(res.data.activities ?? [])
      setTotal(res.data.total ?? 0)
    } catch {
      setError('Impossible de charger l\'activité de l\'utilisateur.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (userId !== null) {
      setUser(null)
      setItems([])
      load(userId, days)
    }
  }, [userId, days, load])

  const toggleExpand = (id: number) => {
    setExpanded(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const grouped = groupByDate(items)

  return (
    <AnimatePresence>
      {userId !== null && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Drawer */}
          <motion.aside
            key="drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md flex flex-col bg-[var(--bg-2)] border-l border-[var(--border-default)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)] shrink-0">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[var(--accent)]" />
                <span className="text-sm font-semibold text-[var(--text-primary)]">Activité utilisateur</span>
              </div>
              <button
                onClick={onClose}
                className="h-7 w-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-3)] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* User info */}
            {user && (
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] shrink-0 bg-[var(--bg-1)]">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-full bg-[var(--accent-dim)] border border-[var(--border-active)] flex items-center justify-center shrink-0">
                    <span className="text-sm font-bold text-[var(--accent)]">
                      {user.full_name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {user.full_name}
                      </span>
                      <Badge variant={ROLE_VARIANT[user.role] ?? 'blue'} className="text-[10px]">
                        {user.role}
                      </Badge>
                      {!user.is_active && (
                        <Badge variant="red" className="text-[10px]">inactif</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <Mail className="h-3 w-3 text-[var(--text-muted)]" />
                      <span className="text-xs text-[var(--text-muted)] truncate">{user.email}</span>
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <Calendar className="h-3 w-3 text-[var(--text-muted)]" />
                      <span className="text-xs text-[var(--text-muted)]">Inscrit le {formatDate(user.date_joined)}</span>
                    </div>
                  </div>
                </div>

                {/* Period filter + total */}
                <div className="flex items-center gap-2 mt-3">
                  <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">Période</span>
                  {[7, 30, 90].map((d) => (
                    <button
                      key={d}
                      onClick={() => setDays(d)}
                      className={cn(
                        'text-xs px-2.5 py-1 rounded-full border transition-all duration-150',
                        days === d
                          ? 'bg-[var(--accent)] text-[var(--primary-foreground)] border-[var(--accent)] font-semibold'
                          : 'bg-[var(--bg-3)] text-[var(--text-muted)] border-[var(--border-default)] hover:border-[var(--border-active)]',
                      )}
                    >
                      {d}j
                    </button>
                  ))}
                  <span className="ml-auto text-xs text-[var(--text-muted)]">
                    {total} action{total !== 1 ? 's' : ''}
                  </span>
                </div>
              </div>
            )}

            {/* Content */}
            <ScrollArea className="flex-1 min-h-0">
              {loading && (
                <div className="flex items-center justify-center py-16">
                  <div className="h-8 w-8 rounded-full border-2 border-[var(--border-active)] border-t-[var(--accent)] animate-spin" />
                </div>
              )}

              {error && !loading && (
                <div className="px-5 py-8 text-center">
                  <p className="text-sm text-[var(--danger)]">{error}</p>
                </div>
              )}

              {!loading && !error && items.length === 0 && (
                <div className="px-5 py-12 text-center">
                  <Activity className="h-8 w-8 text-[var(--text-muted)] mx-auto mb-3 opacity-40" />
                  <p className="text-sm text-[var(--text-muted)]">Aucune activité sur cette période</p>
                </div>
              )}

              {!loading && !error && grouped.map(([date, dayItems]) => (
                <div key={date} className="px-5 py-3">
                  <p className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 sticky top-0 bg-[var(--bg-2)] py-1">
                    {date}
                  </p>
                  <div className="flex flex-col gap-1">
                    {dayItems.map((item) => {
                      const Icon = ACTION_ICON[item.action] ?? Activity
                      const color = ACTION_COLOR[item.action] ?? 'text-[var(--text-muted)]'
                      const isExpanded = expanded.has(item.id)
                      const hasDetail = item.description.length > 60

                      return (
                        <div
                          key={item.id}
                          className="flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-[var(--bg-3)] transition-colors cursor-default"
                          onClick={() => hasDetail && toggleExpand(item.id)}
                        >
                          <div className={cn(
                            'h-7 w-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5',
                            'bg-[var(--bg-3)] border border-[var(--border-default)]',
                          )}>
                            <Icon className={cn('h-3.5 w-3.5', color)} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                {item.action_display}
                              </span>
                              <span className="text-[10px] text-[var(--text-muted)] shrink-0">
                                {formatDateTime(item.created_at).split(',')[1]?.trim() ?? ''}
                              </span>
                            </div>
                            <p className={cn(
                              'text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug',
                              !isExpanded && hasDetail && 'truncate',
                            )}>
                              {item.description || item.action_display}
                            </p>
                            {hasDetail && (
                              <button className="text-[10px] text-[var(--accent)] mt-0.5 flex items-center gap-0.5">
                                {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                                {isExpanded ? 'Réduire' : 'Voir plus'}
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </ScrollArea>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
