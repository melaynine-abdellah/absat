'use client'

import { useState, useEffect, useCallback } from 'react'
import { Kanban } from 'lucide-react'
import { adminApi } from '@/lib/api'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { useTranslation, type DictKey } from '@/lib/i18n'

interface ProjectCard {
  id: number
  title: string
  content_type: string
  owner: string | null
  owner_name: string | null
  updated_at: string
}

interface KanbanData {
  statuses: string[]
  columns: Record<string, ProjectCard[]>
}

const STATUS_KEY: Record<string, DictKey> = {
  draft: 'adm_status_draft',
  in_progress: 'adm_status_in_progress',
  review: 'adm_status_review',
  published: 'adm_status_published',
  archived: 'adm_status_archived',
}

export function ProjectKanban() {
  const { t } = useTranslation()
  const [data, setData] = useState<KanbanData | null>(null)
  const [movingId, setMovingId] = useState<number | null>(null)

  const load = useCallback(() => {
    adminApi.projectsKanban().then((res) => setData(res.data)).catch(() => setData(null))
  }, [])

  useEffect(() => { load() }, [load])

  async function handleMove(card: ProjectCard, fromStatus: string, toStatus: string) {
    if (toStatus === fromStatus) return
    setMovingId(card.id)
    setData((prev) => {
      if (!prev) return prev
      const columns = { ...prev.columns }
      columns[fromStatus] = columns[fromStatus].filter((c) => c.id !== card.id)
      columns[toStatus] = [...(columns[toStatus] ?? []), card]
      return { ...prev, columns }
    })
    try {
      await adminApi.updateProjectStatus(card.id, toStatus)
    } finally {
      setMovingId(null)
    }
  }

  return (
    <Card>
      <CardHeader className="py-4 flex flex-row items-center gap-3">
        <div className="w-7 h-7 rounded-lg bg-[var(--bg-3)] border border-[var(--border-default)] flex items-center justify-center shrink-0">
          <Kanban className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        </div>
        <CardTitle>{t('adm_kanban_title')}</CardTitle>
      </CardHeader>
      <Separator />
      <div className="p-3 overflow-x-auto scroll-thin">
        <div className="flex gap-3 min-w-max">
          {(data?.statuses ?? []).map((statusKey) => (
            <div key={statusKey} className="w-64 shrink-0">
              <p className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-2 px-1">
                {t(STATUS_KEY[statusKey] ?? 'adm_status_draft')}
                <span className="ml-1.5 text-[var(--text-muted)] font-normal">{data?.columns[statusKey]?.length ?? 0}</span>
              </p>
              <div className="space-y-2 min-h-[60px]">
                {(data?.columns[statusKey] ?? []).map((card) => (
                  <div key={card.id} className="rounded-xl bg-[var(--bg-3)] border border-[var(--border-subtle)] p-3">
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{card.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">{card.owner_name ?? card.owner ?? '—'} · {card.content_type}</p>
                    <select
                      value={statusKey}
                      disabled={movingId === card.id}
                      onChange={(e) => handleMove(card, statusKey, e.target.value)}
                      className="input-base text-[11px] h-7 py-0 w-full mt-2"
                    >
                      <option value="" disabled>{t('adm_move_to')}</option>
                      {(data?.statuses ?? []).map((s) => (
                        <option key={s} value={s}>{t(STATUS_KEY[s] ?? 'adm_status_draft')}</option>
                      ))}
                    </select>
                  </div>
                ))}
                {(data?.columns[statusKey] ?? []).length === 0 && (
                  <p className="text-[11px] text-[var(--text-muted)] text-center py-4">{t('adm_kanban_empty')}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}
