'use client'

import { useState, useEffect } from 'react'
import { ShieldCheck, Check, X } from 'lucide-react'
import { adminApi } from '@/lib/api'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { useTranslation } from '@/lib/i18n'

interface TemplateRow {
  id: number
  title: string
  template_type: string
  editable_layers: Record<string, Record<string, boolean>>
  usage_count: number
  created_by: string | null
}

interface RoleRow {
  role: string
  capabilities: Record<string, boolean>
}

interface RolesData {
  capabilities: Array<{ key: string; label: string }>
  roles: RoleRow[]
}

const ROLE_BADGE_MAP: Record<string, 'red' | 'blue' | 'purple'> = {
  admin: 'red', editor: 'blue', designer: 'purple',
}

export function PermissionsPanel() {
  const { t } = useTranslation()
  const [templates, setTemplates] = useState<TemplateRow[]>([])
  const [roles, setRoles] = useState<RolesData | null>(null)

  useEffect(() => {
    adminApi.templatePermissions().then((res) => setTemplates(res.data?.results ?? [])).catch(() => setTemplates([]))
    adminApi.roles().then((res) => setRoles(res.data)).catch(() => setRoles(null))
  }, [])

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="py-4 flex flex-row items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-[var(--bg-3)] border border-[var(--border-default)] flex items-center justify-center shrink-0">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          </div>
          <CardTitle>{t('adm_perm_title')}</CardTitle>
        </CardHeader>
        <Separator />
        <div className="max-h-96 overflow-y-auto scroll-thin divide-y divide-[var(--border-subtle)]">
          {templates.map((tmpl) => {
            const layerCount = Object.keys(tmpl.editable_layers ?? {}).length
            return (
              <div key={tmpl.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{tmpl.title}</p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate capitalize">{tmpl.template_type.replace('_', ' ')} · {tmpl.created_by ?? '—'}</p>
                </div>
                <Badge variant="blue" className="text-[10px] shrink-0">{layerCount} layers</Badge>
                <span className="text-xs text-[var(--text-muted)] shrink-0">{t('adm_perm_usage')}: {tmpl.usage_count}</span>
              </div>
            )
          })}
          {templates.length === 0 && (
            <p className="text-xs text-[var(--text-muted)] text-center py-10">{t('adm_perm_empty')}</p>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader className="py-4"><CardTitle>{t('adm_perm_roles_title')}</CardTitle></CardHeader>
        <Separator />
        <div className="overflow-x-auto scroll-thin">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)]">
                <th className="text-left px-4 py-2.5 font-semibold text-[var(--text-muted)]">Capability</th>
                {roles?.roles.map((r) => (
                  <th key={r.role} className="px-4 py-2.5 text-center">
                    <Badge variant={ROLE_BADGE_MAP[r.role] ?? 'default'} className="text-[10px] capitalize">{r.role}</Badge>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {roles?.capabilities.map((cap) => (
                <tr key={cap.key} className="border-b border-[var(--border-subtle)] last:border-0">
                  <td className="px-4 py-2.5 text-[var(--text-secondary)]">{cap.label}</td>
                  {roles.roles.map((r) => (
                    <td key={r.role} className="px-4 py-2.5 text-center">
                      {r.capabilities[cap.key]
                        ? <Check className="h-3.5 w-3.5 text-[var(--success)] inline" />
                        : <X className="h-3.5 w-3.5 text-[var(--text-muted)]/40 inline" />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
