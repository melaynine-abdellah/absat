'use client'

import { useState, useEffect } from 'react'
import { HardDrive, Image as ImageIcon, Film, Music, FileText } from 'lucide-react'
import { adminApi } from '@/lib/api'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { useTranslation } from '@/lib/i18n'

interface StorageData {
  total_count: number
  total_size_mb: number
  by_type: Record<string, { count: number; total_size_mb: number }>
  largest_files: Array<{
    id: number; title: string; asset_type: string; file_size_mb: number
    uploaded_by: string | null; created_at: string
  }>
  by_user: Array<{ email: string | null; full_name: string | null; count: number; total_size_mb: number }>
}

const TYPE_ICON: Record<string, React.ElementType> = {
  image: ImageIcon,
  video: Film,
  audio: Music,
}

function formatMb(mb: number) {
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`
  return `${mb.toFixed(2)} MB`
}

export function StorageInsights() {
  const { t } = useTranslation()
  const [data, setData] = useState<StorageData | null>(null)

  useEffect(() => {
    adminApi.storage().then((res) => setData(res.data)).catch(() => setData(null))
  }, [])

  const maxTypeSize = Math.max(1, ...Object.values(data?.by_type ?? {}).map((v) => v.total_size_mb))

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5 pb-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent-dim)] border border-[var(--accent)]/20 flex items-center justify-center shrink-0">
              <HardDrive className="h-4 w-4 text-[var(--accent)]" />
            </div>
            <div>
              <p className="text-3xl font-bold text-[var(--text-primary)]">{formatMb(data?.total_size_mb ?? 0)}</p>
              <p className="text-xs text-[var(--text-muted)]">{t('adm_storage_total')} · {data?.total_count ?? 0} files</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="py-4"><CardTitle>{t('adm_storage_by_type')}</CardTitle></CardHeader>
        <Separator />
        <CardContent className="pt-4 space-y-3">
          {Object.entries(data?.by_type ?? {}).map(([assetType, info]) => {
            const Icon = TYPE_ICON[assetType] ?? FileText
            return (
              <div key={assetType} className="flex items-center gap-3">
                <Icon className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                <span className="text-xs font-medium text-[var(--text-primary)] capitalize w-20 shrink-0">{assetType}</span>
                <div className="flex-1 h-2 rounded-full bg-[var(--bg-3)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${Math.max(4, (info.total_size_mb / maxTypeSize) * 100)}%` }}
                  />
                </div>
                <span className="text-xs text-[var(--text-muted)] shrink-0 w-28 text-right">
                  {formatMb(info.total_size_mb)} · {info.count}
                </span>
              </div>
            )
          })}
          {Object.keys(data?.by_type ?? {}).length === 0 && (
            <p className="text-xs text-[var(--text-muted)] text-center py-6">—</p>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="py-4"><CardTitle>{t('adm_storage_largest')}</CardTitle></CardHeader>
          <Separator />
          <div className="max-h-80 overflow-y-auto scroll-thin divide-y divide-[var(--border-subtle)]">
            {(data?.largest_files ?? []).map((f) => (
              <div key={f.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)] truncate">{f.title}</p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">{f.uploaded_by ?? '—'}</p>
                </div>
                <span className="text-xs font-semibold text-[var(--text-secondary)] shrink-0">{formatMb(f.file_size_mb)}</span>
              </div>
            ))}
            {(data?.largest_files ?? []).length === 0 && (
              <p className="text-xs text-[var(--text-muted)] text-center py-6">—</p>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader className="py-4"><CardTitle>{t('adm_storage_by_user')}</CardTitle></CardHeader>
          <Separator />
          <div className="max-h-80 overflow-y-auto scroll-thin divide-y divide-[var(--border-subtle)]">
            {(data?.by_user ?? []).map((u, idx) => (
              <div key={idx} className="flex items-center gap-3 px-4 py-2.5">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)] truncate">{u.full_name ?? u.email ?? '—'}</p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">{u.email ?? ''}</p>
                </div>
                <span className="text-xs font-semibold text-[var(--text-secondary)] shrink-0">{formatMb(u.total_size_mb)} · {u.count}</span>
              </div>
            ))}
            {(data?.by_user ?? []).length === 0 && (
              <p className="text-xs text-[var(--text-muted)] text-center py-6">—</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
