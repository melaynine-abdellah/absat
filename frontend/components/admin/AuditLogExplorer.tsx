'use client'

import { useState, useEffect, useCallback } from 'react'
import { ScrollText, Download, ChevronLeft, ChevronRight } from 'lucide-react'
import { adminApi } from '@/lib/api'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { useTranslation } from '@/lib/i18n'

interface LogEntry {
  id: number
  user_detail?: { full_name: string; email: string }
  action_display: string
  description: string
  object_type: string
  object_id: number | null
  created_at: string
}

const ACTIONS = [
  'login', 'logout', 'template_create', 'template_update', 'asset_upload',
  'project_create', 'project_update', 'transcription_start', 'translation_start',
  'video_export', 'user_create', 'user_update', 'editorial_suggest', 'editorial_chat', 'job_retry',
]

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function AuditLogExplorer() {
  const { t } = useTranslation()
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)
  const [action, setAction] = useState('')
  const [objectType, setObjectType] = useState('')
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    const params: Record<string, string> = {}
    if (action) params.action = action
    if (objectType) params.object_type = objectType
    if (search) params.search = search
    try {
      const res = await adminApi.activity(page, params)
      setLogs(res.data?.results ?? [])
      setHasNext(Boolean(res.data?.next))
    } catch {
      setLogs([])
      setHasNext(false)
    }
  }, [page, action, objectType, search])

  useEffect(() => { load() }, [load])

  function exportUrl() {
    const params: Record<string, string> = {}
    if (action) params.action = action
    if (objectType) params.object_type = objectType
    if (search) params.search = search
    return adminApi.activityExportUrl(params)
  }

  return (
    <Card>
      <CardHeader className="py-4 flex flex-row items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-[var(--bg-3)] border border-[var(--border-default)] flex items-center justify-center shrink-0">
            <ScrollText className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          </div>
          <CardTitle>{t('adm_audit_title')}</CardTitle>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <input
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value) }}
            placeholder={t('adm_audit_search')}
            className="input-base text-xs h-8 py-0 w-44"
          />
          <select value={action} onChange={(e) => { setPage(1); setAction(e.target.value) }} className="input-base text-xs h-8 py-0">
            <option value="">{t('adm_audit_all_actions')}</option>
            {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <input
            value={objectType}
            onChange={(e) => { setPage(1); setObjectType(e.target.value) }}
            placeholder={t('adm_audit_all_types')}
            className="input-base text-xs h-8 py-0 w-28"
          />
          <a
            href={exportUrl()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-[var(--accent)]/30 text-[var(--accent)] bg-[var(--accent-dim)] hover:opacity-80 transition-colors"
          >
            <Download className="h-3 w-3" />
            {t('adm_audit_export')}
          </a>
        </div>
      </CardHeader>
      <Separator />
      <div className="max-h-[55vh] overflow-y-auto scroll-thin divide-y divide-[var(--border-subtle)]">
        {logs.map((log) => (
          <div key={log.id} className="flex items-center gap-3 px-4 py-2.5">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-[var(--text-primary)] truncate">{log.description}</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                {log.user_detail?.full_name ?? '—'} · {log.action_display} · {log.object_type}{log.object_id ? ` #${log.object_id}` : ''}
              </p>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] shrink-0">{formatDateTime(log.created_at)}</span>
          </div>
        ))}
        {logs.length === 0 && (
          <p className="text-xs text-[var(--text-muted)] text-center py-10">—</p>
        )}
      </div>
      <Separator />
      <div className="flex items-center justify-end gap-2 px-4 py-2.5">
        <button
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page === 1}
          className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-3)] transition-all disabled:opacity-30"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="text-xs text-[var(--text-muted)]">{page}</span>
        <button
          onClick={() => setPage((p) => p + 1)}
          disabled={!hasNext}
          className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-3)] transition-all disabled:opacity-30"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </Card>
  )
}
