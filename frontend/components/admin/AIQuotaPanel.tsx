'use client'

import { useState, useEffect, useCallback } from 'react'
import { Gauge, Check, Mic, Languages, Sparkles } from 'lucide-react'
import { adminApi } from '@/lib/api'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Button } from '@/components/ui/button'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { useTranslation } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface QuotaRow {
  role: string
  transcription_daily_limit: number
  translation_daily_limit: number
  editorial_daily_limit: number
  used_today: { transcription: number; translation: number; editorial: number }
}

const FIELDS = ['transcription_daily_limit', 'translation_daily_limit', 'editorial_daily_limit'] as const
const USED_KEYS = {
  transcription_daily_limit: 'transcription',
  translation_daily_limit: 'translation',
  editorial_daily_limit: 'editorial',
} as const

const FIELD_META: Record<typeof FIELDS[number], { icon: React.ElementType; color: string }> = {
  transcription_daily_limit: { icon: Mic,       color: 'text-[var(--text-secondary)]' },
  translation_daily_limit:   { icon: Languages, color: 'text-[var(--text-secondary)]' },
  editorial_daily_limit:     { icon: Sparkles,  color: 'text-[var(--accent)]' },
}

const ROLE_BADGE: Record<string, BadgeVariant> = {
  admin: 'red', editor: 'blue', designer: 'purple',
}

export function AIQuotaPanel() {
  const { t } = useTranslation()
  const [rows, setRows] = useState<QuotaRow[]>([])
  const [saving, setSaving] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  const load = useCallback(() => {
    adminApi.aiQuotas().then((res) => setRows(res.data?.results ?? [])).catch(() => setRows([]))
  }, [])

  useEffect(() => { load() }, [load])

  function updateField(role: string, field: typeof FIELDS[number], value: number) {
    setRows((prev) => prev.map((r) => r.role === role ? { ...r, [field]: value } : r))
  }

  async function handleSave(row: QuotaRow) {
    setSaving(row.role)
    setSaved(null)
    try {
      await adminApi.updateAiQuota({
        role: row.role,
        transcription_daily_limit: row.transcription_daily_limit,
        translation_daily_limit: row.translation_daily_limit,
        editorial_daily_limit: row.editorial_daily_limit,
      })
      setSaved(row.role)
    } finally {
      setSaving(null)
    }
  }

  return (
    <Card>
      <CardHeader className="py-4 flex flex-row items-center gap-3">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white ring-1 ring-white/15"
          style={{ background: 'var(--gradient-brand)', boxShadow: '0 4px 12px -2px var(--accent-glow), inset 0 1px 1px rgba(255,255,255,0.35)' }}
        >
          <Gauge className="h-4 w-4" />
        </div>
        <CardTitle>{t('adm_quota_title')}</CardTitle>
      </CardHeader>
      <Separator />
      <CardContent className="pt-4">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {rows.map((row) => (
            <div
              key={row.role}
              className="flex flex-col rounded-2xl bg-[var(--bg-3)] border border-[var(--border-subtle)] p-4 transition-colors hover:border-[var(--border-default)]"
            >
              {/* Role header */}
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-bold text-[var(--text-primary)] capitalize">{row.role}</span>
                <Badge variant={ROLE_BADGE[row.role] ?? 'default'} className="text-[10px] uppercase">
                  {row.role}
                </Badge>
              </div>

              {/* Quota fields */}
              <div className="flex-1 space-y-4">
                {FIELDS.map((field) => {
                  const used  = row.used_today[USED_KEYS[field]]
                  const limit = row[field]
                  const pct   = limit > 0 ? Math.min(100, (used / limit) * 100) : 0
                  const { icon: Icon, color } = FIELD_META[field]
                  return (
                    <div key={field}>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                          <Icon className={cn('h-3.5 w-3.5', color)} />
                          {field.replace('_daily_limit', '')}
                        </label>
                        <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {used}/{limit}
                        </span>
                      </div>
                      <input
                        type="number"
                        min={0}
                        value={limit}
                        onChange={(e) => updateField(row.role, field, Math.max(0, Number(e.target.value)))}
                        className="input-base w-full mb-2 tabular-nums"
                      />
                      <div className="h-1.5 rounded-full bg-[var(--bg-4)] overflow-hidden">
                        <div
                          className={cn('h-full rounded-full transition-all', pct >= 100 ? 'bg-[var(--danger)]' : 'bg-[var(--accent)]')}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] mt-1">{used} {t('adm_quota_used')}</p>
                    </div>
                  )
                })}
              </div>

              {/* Save */}
              <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[var(--border-subtle)]">
                <Button variant="accent" size="sm" className="w-full justify-center" loading={saving === row.role} onClick={() => handleSave(row)}>
                  <Check className="h-3.5 w-3.5" />
                  {t('adm_quota_save')}
                </Button>
                {saved === row.role && (
                  <span className="text-xs text-[var(--success)] whitespace-nowrap">{t('adm_quota_saved')}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
