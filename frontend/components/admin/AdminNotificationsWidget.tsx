'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Bell } from 'lucide-react'
import { adminApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface NotificationEntry {
  id: number
  kind: string
  title: string
  message: string
  link: string
  is_read: boolean
  created_at: string
}

export function AdminNotificationsWidget() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<NotificationEntry[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  const load = useCallback(() => {
    adminApi.notifications().then((res) => {
      setItems(res.data?.results ?? [])
      setUnreadCount(res.data?.unread_count ?? 0)
    }).catch(() => {})
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  async function handleMarkRead(item: NotificationEntry) {
    if (item.is_read) return
    setItems((prev) => prev.map((i) => i.id === item.id ? { ...i, is_read: true } : i))
    setUnreadCount((c) => Math.max(0, c - 1))
    try {
      await adminApi.markNotificationRead(item.id)
    } catch { /* silent */ }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={t('adm_notif_title')}
        className="relative h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-3)] transition-all"
      >
        <Bell className="h-3.5 w-3.5" />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 h-2 w-2 rounded-full bg-red-500" />
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-1.5 w-80 max-h-96 overflow-y-auto scroll-thin rounded-xl bg-[var(--bg-2)] border border-[var(--border-default)] shadow-elevated z-50">
          <div className="px-3 py-2.5 border-b border-[var(--border-subtle)]">
            <p className="text-xs font-bold text-[var(--text-primary)]">{t('adm_notif_title')}</p>
          </div>
          {items.length === 0 && (
            <p className="text-xs text-[var(--text-muted)] text-center py-8">{t('adm_notif_empty')}</p>
          )}
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => handleMarkRead(item)}
              className={cn(
                'flex flex-col items-start w-full px-3 py-2.5 text-left border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-3)] transition-colors',
                !item.is_read && 'bg-[var(--accent-dim)]'
              )}
            >
              <p className="text-xs font-semibold text-[var(--text-primary)]">{item.title}</p>
              {item.message && <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{item.message}</p>}
              <p className="text-[10px] text-[var(--text-muted)] mt-1">{new Date(item.created_at).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
