'use client'

import { useMemo } from 'react'
import { Trophy } from 'lucide-react'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { useTranslation } from '@/lib/i18n'

interface ActivityEntry {
  user?: { full_name: string; role: string }
}

interface TopActiveUsersProps {
  activity: ActivityEntry[]
}

const ROLE_BADGE_MAP: Record<string, BadgeVariant> = {
  admin: 'red', editor: 'blue', designer: 'purple',
}

function initials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
}

export function TopActiveUsers({ activity }: TopActiveUsersProps) {
  const { t } = useTranslation()

  const ranked = useMemo(() => {
    const counts = new Map<string, { name: string; role: string; count: number }>()
    for (const item of activity) {
      if (!item.user) continue
      const key = item.user.full_name
      const entry = counts.get(key) ?? { name: key, role: item.user.role, count: 0 }
      entry.count += 1
      counts.set(key, entry)
    }
    return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 5)
  }, [activity])

  const maxCount = ranked[0]?.count ?? 1

  return (
    <Card className="h-full">
      <CardHeader className="py-4 flex flex-row items-center gap-3">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white ring-1 ring-white/15"
          style={{ background: 'linear-gradient(145deg, var(--accent) 0%, var(--accent) 100%)', boxShadow: '0 4px 12px -2px rgba(var(--accent-rgb),0.45), inset 0 1px 1px rgba(255,255,255,0.4)' }}
        >
          <Trophy className="h-4 w-4" />
        </div>
        <CardTitle>{t('adm_top_users_title')}</CardTitle>
      </CardHeader>
      <Separator />
      <div className="p-4 space-y-3.5">
        {ranked.length === 0 && (
          <p className="text-xs text-[var(--text-muted)] text-center py-6">{t('adm_top_users_empty')}</p>
        )}
        {ranked.map((u) => (
          <div key={u.name} className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[var(--bg-4)] border border-[var(--border-default)] flex items-center justify-center shrink-0 text-[11px] font-bold text-[var(--text-secondary)]">
              {initials(u.name)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{u.name}</p>
                <span className="text-[11px] text-[var(--text-muted)] shrink-0 tabular-nums">
                  {u.count} {t('adm_actions_suffix')}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--bg-4)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all"
                  style={{ width: `${Math.max(6, (u.count / maxCount) * 100)}%` }}
                />
              </div>
            </div>
            <Badge variant={ROLE_BADGE_MAP[u.role] ?? 'default'} className="text-[10px] shrink-0">
              {u.role}
            </Badge>
          </div>
        ))}
      </div>
    </Card>
  )
}
