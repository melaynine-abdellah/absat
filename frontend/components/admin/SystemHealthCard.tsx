'use client'

import { useState, useEffect } from 'react'
import { HeartPulse, Mic, Languages, Video } from 'lucide-react'
import { adminApi } from '@/lib/api'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { useTranslation, type DictKey } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface HealthData {
  database_ok: boolean
  pipelines: Record<string, Record<string, number>>
}

const TYPE_ICON: Record<string, React.ElementType> = {
  transcription: Mic,
  translation: Languages,
  video: Video,
}

const STATUS_ORDER = ['pending', 'processing', 'completed', 'failed'] as const

const STATUS_BAR_COLOR: Record<string, string> = {
  pending: 'bg-[var(--accent)]',
  processing: 'bg-[var(--text-secondary)]',
  completed: 'bg-[var(--text-primary)]',
  failed: 'bg-red-400',
}

const STATUS_LABEL_KEY: Record<string, DictKey> = {
  pending: 'adm_jobs_summary_pending',
  processing: 'adm_jobs_summary_processing',
  completed: 'adm_jobs_summary_completed',
  failed: 'adm_jobs_summary_failed',
}

export function SystemHealthCard() {
  const { t } = useTranslation()
  const [health, setHealth] = useState<HealthData | null>(null)

  useEffect(() => {
    adminApi.systemHealth()
      .then((res) => setHealth(res.data))
      .catch(() => setHealth(null))
  }, [])

  return (
    <Card className="h-full">
      <CardHeader className="py-4 flex flex-row items-center gap-3">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white ring-1 ring-white/15"
          style={{ background: 'var(--gradient-brand)', boxShadow: '0 4px 12px -2px var(--accent-glow), inset 0 1px 1px rgba(255,255,255,0.35)' }}
        >
          <HeartPulse className="h-4 w-4" />
        </div>
        <CardTitle>{t('adm_health_title')}</CardTitle>
        {health && (
          <Badge variant={health.database_ok ? 'green' : 'red'} className="ms-auto text-[10px] gap-1.5">
            <span className="relative flex h-1.5 w-1.5">
              {health.database_ok && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--text-primary)] opacity-75" />
              )}
              <span className={cn('relative inline-flex h-1.5 w-1.5 rounded-full', health.database_ok ? 'bg-[var(--text-primary)]' : 'bg-red-400')} />
            </span>
            {health.database_ok ? t('adm_health_db_ok') : t('adm_health_db_down')}
          </Badge>
        )}
      </CardHeader>
      <Separator />
      <CardContent className="pt-4">
        <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
          {t('adm_health_pipelines')}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-1 gap-3">
          {Object.entries(health?.pipelines ?? {}).map(([jobType, counts]) => {
            const Icon = TYPE_ICON[jobType] ?? Mic
            const total = Object.values(counts).reduce((sum, c) => sum + c, 0)
            const segments = STATUS_ORDER
              .map((status) => ({ status, count: counts[status] ?? 0 }))
              .filter((s) => s.count > 0)

            return (
              <div key={jobType} className="rounded-xl bg-[var(--bg-3)] border border-[var(--border-subtle)] p-3.5 transition-colors hover:border-[var(--border-default)]">
                <div className="flex items-center gap-2 mb-2.5">
                  <div className="w-6 h-6 rounded-lg bg-[var(--accent-dim)] border border-[var(--accent)]/20 flex items-center justify-center shrink-0">
                    <Icon className="h-3.5 w-3.5 text-[var(--accent)]" />
                  </div>
                  <span className="text-xs font-semibold text-[var(--text-primary)] capitalize">{jobType}</span>
                  <span className="ms-auto text-lg font-black text-[var(--text-primary)] tabular-nums leading-none">{total}</span>
                </div>
                {total > 0 ? (
                  <>
                    <div className="h-1.5 rounded-full bg-[var(--bg-4)] overflow-hidden flex">
                      {segments.map(({ status, count }) => (
                        <div
                          key={status}
                          className={STATUS_BAR_COLOR[status] ?? 'bg-[var(--text-muted)]'}
                          style={{ width: `${(count / total) * 100}%` }}
                        />
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2.5">
                      {segments.map(({ status, count }) => (
                        <span key={status} className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                          <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', STATUS_BAR_COLOR[status] ?? 'bg-[var(--text-muted)]')} />
                          {count} {t(STATUS_LABEL_KEY[status] ?? 'adm_jobs_summary_pending')}
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <span className="text-[11px] text-[var(--text-muted)]">—</span>
                )}
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
