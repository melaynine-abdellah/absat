'use client'

import { useState, useEffect, useCallback } from 'react'
import { FileBarChart, Bell, Check, Sparkles, AlertTriangle } from 'lucide-react'
import { adminApi } from '@/lib/api'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useTranslation } from '@/lib/i18n'

interface AlertEntry {
  id: number
  metric_key: string
  date: string
  value: number
  baseline_mean: number
  baseline_stddev: number
  z_score: number
  acknowledged: boolean
  created_at: string
}

function formatDateTime(iso: string | null) {
  if (!iso) return null
  return new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function ReportsAlerts() {
  const { t } = useTranslation()
  const [reportText, setReportText] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [recipients, setRecipients] = useState('')
  const [lastSent, setLastSent] = useState<string | null>(null)
  const [savingConfig, setSavingConfig] = useState(false)
  const [savedConfig, setSavedConfig] = useState(false)
  const [alerts, setAlerts] = useState<AlertEntry[]>([])
  const [ackingId, setAckingId] = useState<number | null>(null)

  const loadAlerts = useCallback(() => {
    adminApi.alerts(false).then((res) => setAlerts(res.data?.results ?? [])).catch(() => setAlerts([]))
  }, [])

  useEffect(() => {
    adminApi.reportConfig().then((res) => {
      setRecipients(res.data?.recipient_emails ?? '')
      setLastSent(res.data?.last_sent_at ?? null)
    }).catch(() => {})
    loadAlerts()
  }, [loadAlerts])

  async function handleGenerate() {
    setGenerating(true)
    try {
      const res = await adminApi.weeklyReport()
      setReportText(res.data?.text ?? null)
    } finally {
      setGenerating(false)
    }
  }

  async function handleSaveConfig() {
    setSavingConfig(true)
    setSavedConfig(false)
    try {
      await adminApi.updateReportConfig({ recipient_emails: recipients })
      setSavedConfig(true)
    } finally {
      setSavingConfig(false)
    }
  }

  async function handleAck(id: number) {
    setAckingId(id)
    try {
      await adminApi.ackAlert(id)
      setAlerts((prev) => prev.filter((a) => a.id !== id))
    } finally {
      setAckingId(null)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="py-4 flex flex-row items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-[var(--bg-3)] border border-[var(--border-default)] flex items-center justify-center shrink-0">
            <FileBarChart className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          </div>
          <CardTitle>{t('adm_reports_title')}</CardTitle>
        </CardHeader>
        <Separator />
        <CardContent className="pt-4 space-y-4">
          <div className="flex items-center gap-3">
            <Button variant="accent" size="sm" loading={generating} onClick={handleGenerate}>
              <Sparkles className="h-3.5 w-3.5" />
              {t('adm_reports_generate')}
            </Button>
            <span className="text-xs text-[var(--text-muted)]">
              {t('adm_reports_last_sent')}: {formatDateTime(lastSent) ?? t('adm_reports_never')}
            </span>
          </div>

          {reportText && (
            <pre className="rounded-xl bg-[var(--bg-3)] border border-[var(--border-subtle)] p-4 text-[11px] text-[var(--text-secondary)] whitespace-pre-wrap max-h-72 overflow-y-auto scroll-thin">
              {reportText}
            </pre>
          )}

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] font-semibold mb-1.5">
              {t('adm_reports_recipients')}
            </label>
            <div className="flex items-center gap-2">
              <input
                value={recipients}
                onChange={(e) => { setRecipients(e.target.value); setSavedConfig(false) }}
                placeholder="admin@mpp.com, ops@mpp.com"
                className="input-base flex-1 text-xs"
              />
              <Button variant="ghost" size="sm" loading={savingConfig} onClick={handleSaveConfig}>
                <Check className="h-3.5 w-3.5" />
                {t('adm_reports_save')}
              </Button>
            </div>
            {savedConfig && <p className="text-xs text-[var(--success)] mt-1.5">{t('adm_reports_saved')}</p>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-4 flex flex-row items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-[var(--bg-3)] border border-[var(--border-default)] flex items-center justify-center shrink-0">
            <Bell className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          </div>
          <CardTitle>{t('adm_alerts_title')}</CardTitle>
        </CardHeader>
        <Separator />
        <div className="divide-y divide-[var(--border-subtle)]">
          {alerts.map((alert) => (
            <div key={alert.id} className="flex items-center gap-3 px-4 py-2.5">
              <div className="w-8 h-8 rounded-lg bg-orange-400/10 border border-orange-400/20 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-3.5 w-3.5 text-orange-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-[var(--text-primary)] truncate capitalize">{alert.metric_key.replace('_', ' ')} — {alert.date}</p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  value {alert.value} (baseline {alert.baseline_mean.toFixed(1)} ± {alert.baseline_stddev.toFixed(1)}, z={alert.z_score.toFixed(2)})
                </p>
              </div>
              <button
                onClick={() => handleAck(alert.id)}
                disabled={ackingId === alert.id}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-[var(--accent)]/30 text-[var(--accent)] bg-[var(--accent-dim)] hover:opacity-80 transition-colors disabled:opacity-40 shrink-0"
              >
                <Check className="h-3 w-3" />
                {t('adm_alerts_ack')}
              </button>
            </div>
          ))}
          {alerts.length === 0 && (
            <p className="text-xs text-[var(--text-muted)] text-center py-10">
              <Badge variant="green" className="text-[10px]">{t('adm_alerts_none')}</Badge>
            </p>
          )}
        </div>
      </Card>
    </div>
  )
}
