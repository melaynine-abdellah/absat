'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { RefreshCw, Mic, Languages, Video, RotateCcw, Clock, Loader2, CheckCircle2, XCircle, ListChecks } from 'lucide-react'
import { adminApi } from '@/lib/api'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { useTranslation, type DictKey } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface JobEntry {
  id: number
  job_type: 'transcription' | 'translation' | 'video'
  title: string
  status: string
  error_message: string
  created_by: string | null
  created_by_name: string | null
  created_at: string
  updated_at: string
}

const TYPE_ICON: Record<string, React.ElementType> = {
  transcription: Mic,
  translation: Languages,
  video: Video,
}

/* Soft colored tile per job type — keeps a long list colorful but light. */
const TYPE_TILE: Record<string, string> = {
  transcription: 'bg-[rgba(var(--fg-rgb),0.07)] text-[var(--text-secondary)] ring-[var(--panel-border)]',
  translation:   'bg-[rgba(var(--fg-rgb),0.07)] text-[var(--text-secondary)] ring-[var(--panel-border)]',
  video:         'bg-[rgba(var(--fg-rgb),0.07)] text-[var(--text-secondary)] ring-[var(--panel-border)]',
}

const STATUS_VARIANT: Record<string, BadgeVariant> = {
  pending: 'gold',
  processing: 'blue',
  completed: 'green',
  failed: 'red',
  draft: 'gold',
}

const STATUS_ICON: Record<string, React.ElementType> = {
  pending: Clock,
  processing: Loader2,
  completed: CheckCircle2,
  failed: XCircle,
  draft: Clock,
}

const SUMMARY_KEYS: Record<string, DictKey> = {
  pending: 'adm_jobs_summary_pending',
  processing: 'adm_jobs_summary_processing',
  completed: 'adm_jobs_summary_completed',
  failed: 'adm_jobs_summary_failed',
}

const SUMMARY_STYLE: Record<string, string> = {
  pending: 'border-[rgba(var(--accent-rgb),0.3)] bg-[var(--accent-dim)] text-[var(--accent)]',
  processing: 'border-[var(--panel-border)] bg-[rgba(var(--fg-rgb),0.07)] text-[var(--text-secondary)]',
  completed: 'border-[var(--panel-border)] bg-[rgba(var(--fg-rgb),0.07)] text-[var(--text-primary)]',
  failed: 'border-red-400/20 bg-red-400/10 text-red-400',
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function JobsQueueTab() {
  const { t } = useTranslation()
  const [jobs, setJobs] = useState<JobEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [retryingId, setRetryingId] = useState<number | null>(null)
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminApi.jobs({
        ...(typeFilter ? { type: typeFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      })
      setJobs(res.data?.results ?? [])
    } catch {
      setJobs([])
    } finally {
      setLoading(false)
    }
  }, [typeFilter, statusFilter])

  useEffect(() => { load() }, [load])

  const summary = useMemo(() => {
    const counts: Record<string, number> = { pending: 0, processing: 0, completed: 0, failed: 0 }
    for (const job of jobs) {
      if (counts[job.status] !== undefined) counts[job.status] += 1
    }
    return counts
  }, [jobs])

  async function handleRetry(job: JobEntry) {
    setRetryingId(job.id)
    try {
      await adminApi.retryJob(job.job_type, job.id)
      await load()
    } finally {
      setRetryingId(null)
    }
  }

  const typeOptions = ['transcription', 'translation', 'video']
  const statusOptions = ['pending', 'processing', 'completed', 'failed']

  return (
    <Card>
      <CardHeader className="py-4 flex flex-row items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white ring-1 ring-white/15"
            style={{ background: 'var(--gradient-brand)', boxShadow: '0 4px 12px -2px var(--accent-glow), inset 0 1px 1px rgba(255,255,255,0.35)' }}
          >
            <ListChecks className="h-4 w-4" />
          </div>
          <div>
            <CardTitle>{t('adm_jobs_title')}</CardTitle>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">{jobs.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="input-base text-xs h-8 py-0"
          >
            <option value="">{t('adm_jobs_all_types')}</option>
            {typeOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-base text-xs h-8 py-0"
          >
            <option value="">{t('adm_jobs_all_status')}</option>
            {statusOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
          </select>
          <button
            onClick={load}
            disabled={loading}
            className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-3)] transition-all disabled:opacity-40"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          </button>
        </div>
      </CardHeader>
      <Separator />

      <CardContent className="py-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {statusOptions.map((status) => {
            const Icon = STATUS_ICON[status]
            return (
              <div
                key={status}
                className={cn('rounded-xl border p-3 flex items-center gap-3', SUMMARY_STYLE[status])}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-2xl font-bold leading-none">{summary[status] ?? 0}</p>
                  <p className="text-[11px] font-medium mt-1 truncate">{t(SUMMARY_KEYS[status])}</p>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
      <Separator />

      <div className="max-h-[60vh] overflow-y-auto scroll-thin">
        {jobs.length === 0 && !loading && (
          <p className="text-xs text-[var(--text-muted)] text-center py-10">{t('adm_jobs_empty')}</p>
        )}

        {/* Column headers (desktop) */}
        {jobs.length > 0 && (
          <div className="hidden md:grid grid-cols-[2.5rem_1fr_9rem_9rem_8rem_auto] gap-3 px-4 py-2 text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
            <span />
            <span>{t('adm_jobs_col_title')}</span>
            <span>{t('adm_jobs_col_user')}</span>
            <span>{t('adm_jobs_col_date')}</span>
            <span>{t('adm_jobs_col_status')}</span>
            <span />
          </div>
        )}

        <div className="divide-y divide-[var(--border-subtle)]">
          {jobs.map((job) => {
            const Icon = TYPE_ICON[job.job_type] ?? Mic
            const StatusIcon = STATUS_ICON[job.status] ?? Clock
            return (
              <div
                key={`${job.job_type}-${job.id}`}
                className="grid grid-cols-[2.5rem_1fr] md:grid-cols-[2.5rem_1fr_9rem_9rem_8rem_auto] gap-3 items-center px-4 py-3 transition-colors hover:bg-[var(--bg-3)]"
              >
                <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ring-1', TYPE_TILE[job.job_type] ?? 'bg-[var(--bg-3)] text-[var(--text-muted)] ring-[var(--border-default)]')} title={job.job_type}>
                  <Icon className="h-4 w-4" />
                </div>

                <div className="min-w-0">
                  <p dir="auto" className="text-sm font-semibold text-[var(--text-primary)] truncate" style={{ unicodeBidi: 'plaintext' }}>
                    {job.title || `#${job.id}`}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate capitalize">{job.job_type}</p>
                  {job.error_message && (
                    <p dir="auto" className="text-[11px] text-red-400 mt-1 truncate" style={{ unicodeBidi: 'plaintext' }}>
                      {job.error_message}
                    </p>
                  )}
                  {/* Mobile-only meta row */}
                  <div className="flex md:hidden items-center gap-2 mt-1.5 flex-wrap">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {job.created_by_name ?? job.created_by ?? '—'} · {formatDateTime(job.created_at)}
                    </span>
                    <Badge variant={STATUS_VARIANT[job.status] ?? 'blue'} className="text-[10px]">
                      <StatusIcon className={cn('h-3 w-3', job.status === 'processing' && 'animate-spin')} />
                      {job.status}
                    </Badge>
                  </div>
                </div>

                <p className="hidden md:block text-xs text-[var(--text-secondary)] truncate">
                  {job.created_by_name ?? job.created_by ?? '—'}
                </p>

                <p className="hidden md:block text-xs text-[var(--text-secondary)] truncate">
                  {formatDateTime(job.created_at)}
                </p>

                <div className="hidden md:block">
                  <Badge variant={STATUS_VARIANT[job.status] ?? 'blue'} className="text-[10px]">
                    <StatusIcon className={cn('h-3 w-3', job.status === 'processing' && 'animate-spin')} />
                    {job.status}
                  </Badge>
                </div>

                <div className="flex items-center justify-end">
                  {job.status === 'failed' && (
                    <button
                      onClick={() => handleRetry(job)}
                      disabled={retryingId === job.id}
                      title={t('adm_jobs_retry')}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-[var(--accent)]/30 text-[var(--accent)] bg-[var(--accent-dim)] hover:opacity-80 transition-colors disabled:opacity-40 shrink-0"
                    >
                      <RotateCcw className={cn('h-3 w-3', retryingId === job.id && 'animate-spin')} />
                      <span className="hidden lg:inline">{t('adm_jobs_retry')}</span>
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </Card>
  )
}
