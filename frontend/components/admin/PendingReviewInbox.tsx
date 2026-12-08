'use client'

import { useState, useEffect, useCallback } from 'react'
import { Clock, Layers, CheckCircle2, XCircle } from 'lucide-react'
import { adminApi, templatesApi } from '@/lib/api'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { useTranslation } from '@/lib/i18n'

interface ReviewItem {
  id: number
  title: string
  template_type: string
  created_by: string | null
  created_by_name: string | null
  updated_at: string
  age_hours: number
}

export function PendingReviewInbox() {
  const { t } = useTranslation()
  const [items, setItems] = useState<ReviewItem[]>([])
  const [actioningId, setActioningId] = useState<number | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await adminApi.pendingReview()
      setItems(res.data?.results ?? [])
    } catch {
      setItems([])
    }
  }, [])

  useEffect(() => { load() }, [load])

  async function handleAction(id: number, action: 'approve' | 'reject') {
    setActioningId(id)
    try {
      if (action === 'approve') await templatesApi.approve(id)
      else await templatesApi.reject(id)
      setItems((prev) => prev.filter((item) => item.id !== id))
    } catch { /* silent */ } finally {
      setActioningId(null)
    }
  }

  return (
    <Card>
      <CardHeader className="py-4 flex flex-row items-center gap-3">
        <div className="w-7 h-7 rounded-lg bg-orange-400/10 border border-orange-400/20 flex items-center justify-center shrink-0">
          <Clock className="h-3.5 w-3.5 text-orange-400" />
        </div>
        <CardTitle className="flex items-center gap-2">
          {t('adm_pending_tmpls')}
          {items.length > 0 && (
            <span className="ml-1 px-2 py-0.5 rounded-full bg-orange-400/10 text-orange-400 text-xs font-bold border border-orange-400/20">
              {items.length}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <Separator />
      <div className="p-3 space-y-2">
        {items.length === 0 && (
          <p className="text-xs text-[var(--text-muted)] text-center py-10">{t('adm_review_empty')}</p>
        )}
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[var(--bg-3)] border border-[var(--border-subtle)] hover:border-[var(--border-default)] transition-colors"
          >
            <div className="w-8 h-8 rounded-lg bg-orange-400/10 border border-orange-400/20 flex items-center justify-center shrink-0">
              <Layers className="h-3.5 w-3.5 text-orange-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[var(--text-primary)] truncate">{item.title}</p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {item.created_by_name ?? item.created_by ?? '—'} · {item.template_type.replace('_', ' ')} · {item.age_hours.toFixed(1)} {t('adm_age_hours')}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => handleAction(item.id, 'reject')}
                disabled={actioningId === item.id}
                title={t('adm_reject')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-500/20 text-red-400 bg-red-500/5 hover:bg-red-500/15 transition-colors disabled:opacity-40"
              >
                <XCircle className="h-3.5 w-3.5" />
                {t('adm_reject')}
              </button>
              <button
                onClick={() => handleAction(item.id, 'approve')}
                disabled={actioningId === item.id}
                title={t('adm_approve')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--panel-border)] text-[var(--text-primary)] bg-[rgba(var(--fg-rgb),0.07)] hover:bg-[rgba(var(--fg-rgb),0.07)] transition-colors disabled:opacity-40"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t('adm_approve')}
              </button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}
