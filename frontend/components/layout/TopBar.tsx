'use client'

import { useState, useEffect, useRef, useId } from 'react'
import {
  Search, Bell, Command, X,
  LogIn, Layers, ImageIcon, FolderOpen, Mic2,
  Languages, Video, Settings, BellOff,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { AutosaveStatus } from '@/components/shared/AutosaveStatus'
import { adminApi } from '@/lib/api'
import { getUser } from '@/lib/auth'
import { formatRelative } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

interface NotifItem {
  id:          number
  action:      string
  description: string
  user_detail?: { full_name: string; role: string }
  created_at:  string
}

const ACTION_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  login:                    LogIn,
  template_created:         Layers,
  template_updated:         Layers,
  template_update:          Layers,
  template_publish_request: Layers,
  template_approved:        Layers,
  template_rejected:        Layers,
  asset_uploaded:           ImageIcon,
  project_created:          FolderOpen,
  transcription_started:    Mic2,
  translation_started:      Languages,
  video_export:             Video,
}

interface TopBarProps {
  title?:      string
  subtitle?:   string
  actions?:    React.ReactNode
  showSearch?: boolean
  saving?:     boolean
  saved?:      boolean
  onSearch?:   (q: string) => void
}

export function TopBar({
  title, subtitle, actions, showSearch = true, saving, saved, onSearch,
}: TopBarProps) {
  const { t } = useTranslation()
  const notifPanelId = useId()
  const [focused,       setFocused]       = useState(false)
  const [query,         setQuery]         = useState('')
  const [notifOpen,     setNotifOpen]     = useState(false)
  const [notifs,        setNotifs]        = useState<NotifItem[]>([])
  const [notifLoading,  setNotifLoading]  = useState(false)
  const [notifFetched,  setNotifFetched]  = useState(false)
  const [hasNew,        setHasNew]        = useState(true)
  const panelRef = useRef<HTMLDivElement>(null)

  /* Close panel on outside click */
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  /* Close on Escape */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && notifOpen) setNotifOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [notifOpen])

  /* Lazy-fetch notifications the first time the panel opens */
  useEffect(() => {
    if (!notifOpen || notifFetched) return
    const user = getUser()
    if (user?.role !== 'admin') {
      setNotifFetched(true)
      return
    }
    setNotifLoading(true)
    adminApi.activity(1)
      .then((res) => {
        setNotifs((res.data?.results ?? res.data ?? []).slice(0, 6))
      })
      .catch(() => {})
      .finally(() => {
        setNotifLoading(false)
        setNotifFetched(true)
      })
  }, [notifOpen, notifFetched])

  function toggleNotif() {
    setNotifOpen((v) => !v)
    setHasNew(false)
  }

  function handleQueryChange(e: React.ChangeEvent<HTMLInputElement>) {
    const v = e.target.value
    setQuery(v)
    onSearch?.(v)
  }

  function clearSearch() {
    setQuery('')
    onSearch?.('')
  }

  return (
    <header className="relative z-30 flex flex-wrap items-center gap-x-4 gap-y-3 px-3 sm:px-6 pt-5 pb-4 shrink-0">
      {/* Title block — large, light display type */}
      {(title || subtitle) && (
        <div className="shrink-0 min-w-0">
          {title && (
            <h1 className="noir-display text-[28px] sm:text-[38px] text-[var(--text-primary)]">{title}</h1>
          )}
          {subtitle && (
            <p className="text-[13px] text-[var(--text-muted)] mt-1.5 leading-tight">{subtitle}</p>
          )}
        </div>
      )}

      {/* Search pill */}
      {showSearch && (
        <div className="flex-1 min-w-[220px] max-w-[520px] md:ms-4" role="search">
          <label className="flex items-center gap-2.5 h-12 rounded-full px-4"
            style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', backdropFilter: 'blur(16px)' }}>
            <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            <input
              placeholder={t('search')}
              value={query}
              onChange={handleQueryChange}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              aria-label={t('search')}
              className="flex-1 min-w-0 bg-transparent outline-none text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            {query ? (
              <button onMouseDown={(e) => e.preventDefault()} onClick={clearSearch} aria-label="Clear search"
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1">
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : !focused ? (
              <span aria-hidden="true" className="flex items-center gap-0.5 text-[11px] text-[var(--text-muted)] select-none">
                <Command className="h-2.5 w-2.5" />K
              </span>
            ) : null}
          </label>
        </div>
      )}

      <div className="flex-1" />

      {actions && <div className="flex items-center gap-2">{actions}</div>}

      {(saving !== undefined || saved !== undefined) && (
        <AutosaveStatus saving={!!saving} saved={!!saved} />
      )}

      {/* Notification bell */}
      <div ref={panelRef} className="relative">
        <button
          onClick={toggleNotif}
          aria-label={hasNew ? 'Notifications — new activity' : 'Notifications'}
          aria-expanded={notifOpen}
          aria-controls={notifPanelId}
          aria-haspopup="dialog"
          className="relative noir-round"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {hasNew && (
            <span
              aria-hidden="true"
              className="absolute top-[11px] end-[12px] h-[7px] w-[7px] rounded-full bg-[var(--accent-solid)]"
            />
          )}
        </button>

        <AnimatePresence>
          {notifOpen && (
            <motion.div
              id={notifPanelId}
              role="dialog"
              aria-label="Notifications"
              aria-modal="false"
              initial={{ opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.16 }}
              className="absolute end-0 top-14 w-80 bg-[var(--popover)] border border-[var(--border-default)] rounded-[22px] z-50 overflow-hidden"
              style={{ boxShadow: 'var(--shadow-lg)' }}
            >
              {/* Panel header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
                <span className="text-sm font-semibold text-[var(--text-primary)]">{t('notif')}</span>
                <button
                  onClick={() => setNotifOpen(false)}
                  aria-label="Close notifications"
                  className="icon-btn rounded-md"
                  style={{ minWidth: '28px', minHeight: '28px' }}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Body */}
              {notifLoading ? (
                <div className="p-4 space-y-3" role="status" aria-label="Loading notifications">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex gap-3 items-start">
                      <div className="skeleton h-7 w-7 rounded-full shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <div className="skeleton h-3 w-3/4 rounded" />
                        <div className="skeleton h-2.5 w-1/2 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : notifs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 gap-3">
                  <BellOff className="h-7 w-7 text-[var(--text-muted)]" aria-hidden="true" />
                  <p className="text-sm text-[var(--text-muted)]">{t('no_notif')}</p>
                </div>
              ) : (
                <ul className="py-1 max-h-72 overflow-y-auto scroll-thin" aria-label="Recent activity">
                  {notifs.map((n) => {
                    const Icon = ACTION_ICONS[n.action] ?? Settings
                    return (
                      <li
                        key={n.id}
                        className="flex gap-3 items-start px-4 py-3 hover:bg-[var(--bg-3)] transition-colors"
                      >
                        <div
                          className="w-7 h-7 rounded-full bg-[var(--accent-dim)] flex items-center justify-center shrink-0 mt-0.5"
                          aria-hidden="true"
                        >
                          <Icon className="h-3.5 w-3.5 text-[var(--accent)]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          {n.user_detail && (
                            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {n.user_detail.full_name}
                            </p>
                          )}
                          <p className="text-xs text-[var(--text-muted)] leading-relaxed">{n.description}</p>
                          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                            <time dateTime={n.created_at}>{formatRelative(n.created_at)}</time>
                          </p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}

              {notifs.length > 0 && (
                <div className="border-t border-[var(--border-subtle)] px-4 py-2.5">
                  <a
                    href="/admin-dashboard"
                    className="text-xs text-[var(--accent)] hover:underline font-medium underline-offset-2"
                  >
                    {t('view_all')}
                  </a>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  )
}
