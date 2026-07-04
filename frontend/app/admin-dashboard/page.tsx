'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users, Plus, RefreshCw,
  Trash2, Edit2, ShieldCheck, ShieldOff, X, Check, Eye, EyeOff,
  Activity, LayoutDashboard, ListChecks, Inbox, HardDrive,
  Sparkles, ScrollText, KeyRound, KanbanSquare, BellRing,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { TopBar } from '@/components/layout/TopBar'
import { DashboardHero } from '@/components/admin/DashboardHero'
import { TopActiveUsers } from '@/components/admin/TopActiveUsers'
import { OverviewHeroCards } from '@/components/admin/OverviewHeroCards'
import { ActivityBarChart } from '@/components/admin/ActivityBarChart'
import { RoleBreakdownPanel } from '@/components/admin/RoleBreakdownPanel'
import { RecentActivityTable } from '@/components/admin/RecentActivityTable'
import { UserActivityDrawer } from '@/components/admin/UserActivityDrawer'
import { AIUsageSection } from '@/components/admin/AIUsageSection'
import { SystemHealthCard } from '@/components/admin/SystemHealthCard'
import { JobsQueueTab } from '@/components/admin/JobsQueueTab'
import { PendingReviewInbox } from '@/components/admin/PendingReviewInbox'
import { StorageInsights } from '@/components/admin/StorageInsights'
import { AIQuotaPanel } from '@/components/admin/AIQuotaPanel'
import { AuditLogExplorer } from '@/components/admin/AuditLogExplorer'
import { PermissionsPanel } from '@/components/admin/PermissionsPanel'
import { ProjectKanban } from '@/components/admin/ProjectKanban'
import { ReportsAlerts } from '@/components/admin/ReportsAlerts'
import { AdminSearchWidget } from '@/components/admin/AdminSearchWidget'
import { AdminNotificationsWidget } from '@/components/admin/AdminNotificationsWidget'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { adminApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'

interface StatsData {
  total_users?:      number
  total_templates?:  number
  total_assets?:     number
  total_projects?:   number
  users_by_role?:    { admin: number; editor: number; designer: number }
}

interface ActivityEntry {
  id:          number
  user?:       { full_name: string; role: string }
  action:      string
  description: string
  created_at:  string
}

interface UserEntry {
  id:          number
  full_name:   string
  email:       string
  role:        string
  is_active:   boolean
  date_joined: string
  last_login?: string | null
}

const EMPTY_STATS: StatsData = {
  total_users: 0, total_templates: 0, total_assets: 0, total_projects: 0,
  users_by_role: { admin: 0, editor: 0, designer: 0 },
}

function buildChartData(items: ActivityEntry[]) {
  const counts: Record<string, number> = {}
  const now = new Date()
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const key = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    counts[key] = 0
  }
  items.forEach((item) => {
    const key = new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    if (key in counts) counts[key]++
  })
  return Object.entries(counts).map(([date, count]) => ({ date, count }))
}

const ROLE_BADGE_MAP: Record<string, 'red'|'blue'|'purple'> = {
  admin: 'red', editor: 'blue', designer: 'purple',
}

interface UserFormData {
  full_name: string; email: string; password: string; role: string
}

const EMPTY_FORM: UserFormData = { full_name: '', email: '', password: '', role: 'editor' }

function stringifyApiValue(value: unknown): string | null {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map((item) => stringifyApiValue(item) ?? String(item)).join(' ')
  if (value && typeof value === 'object') {
    const first = Object.values(value as Record<string, unknown>)[0]
    return stringifyApiValue(first)
  }
  return null
}

function getApiErrorMessage(error: unknown, fallback: string) {
  const response = error && typeof error === 'object' && 'response' in error
    ? (error as { response?: { data?: unknown } }).response
    : undefined

  const data = response?.data
  if (typeof data === 'string') return data
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>
    const detail = stringifyApiValue(record.detail ?? record.non_field_errors)
    if (detail) return detail

    const [field, value] = Object.entries(record)[0] ?? []
    const message = stringifyApiValue(value)
    if (field && message) return `${field}: ${message}`
  }

  return fallback
}

function formatLastLogin(iso: string | null | undefined, never: string) {
  if (!iso) return never
  return new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function AdminDashboard() {
  const { t } = useTranslation()
  const [stats,       setStats]       = useState<StatsData>(EMPTY_STATS)
  const [activity,    setActivity]    = useState<ActivityEntry[]>([])
  const [chartData,   setChartData]   = useState<Array<{date: string; count: number}>>([])
  const [users,       setUsers]       = useState<UserEntry[]>([])
  const [loading,          setLoading]          = useState(true)
  const [searchQuery,      setSearchQuery]      = useState('')

  /* User modal state */
  const [modalOpen,  setModalOpen]  = useState(false)
  const [editUser,   setEditUser]   = useState<UserEntry | null>(null)
  const [form,       setForm]       = useState<UserFormData>(EMPTY_FORM)
  const [showPass,   setShowPass]   = useState(false)
  const [saving,     setSaving]     = useState(false)
  const [formError,  setFormError]  = useState<string | null>(null)
  const [deleteId,       setDeleteId]       = useState<number | null>(null)
  const [activityUserId, setActivityUserId] = useState<number | null>(null)

  /* Bulk user actions */
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [bulkRole,     setBulkRole]     = useState('editor')
  const [bulkLoading,  setBulkLoading]  = useState<string | null>(null)

  async function fetchData() {
    setLoading(true)
    try {
      const [sRes, aRes, uRes] = await Promise.all([
        adminApi.stats(), adminApi.activity(), adminApi.users(),
      ])

      const raw = sRes.data
      setStats({
        total_users:      raw.users?.total,
        total_templates:  raw.templates?.total,
        total_assets:     raw.media_assets?.total,
        total_projects:   raw.projects?.total ?? 0,
        users_by_role: {
          admin:    raw.users?.admins    ?? 0,
          editor:   raw.users?.editors   ?? 0,
          designer: raw.users?.designers ?? 0,
        },
      })

      const rawActivity: ActivityEntry[] = (aRes.data?.results ?? aRes.data ?? []).map(
        (a: Record<string, unknown> & { user_detail?: { full_name: string; role: string } }) => ({
          ...a,
          user: a.user_detail ?? a.user,
        })
      )
      setActivity(rawActivity)
      setChartData(buildChartData(rawActivity))

      setUsers(uRes.data?.results ?? uRes.data ?? [])
    } catch {
      setStats(EMPTY_STATS)
      setActivity([])
      setChartData(buildChartData([]))
      setUsers([])
    } finally { setLoading(false) }
  }

  useEffect(() => { fetchData() }, [])

  function openCreate() {
    setEditUser(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setShowPass(false)
    setModalOpen(true)
  }

  function openEdit(u: UserEntry) {
    setEditUser(u)
    setForm({ full_name: u.full_name, email: u.email, password: '', role: u.role })
    setFormError(null)
    setShowPass(false)
    setModalOpen(true)
  }

  async function handleSave() {
    setSaving(true)
    setFormError(null)
    try {
      if (editUser) {
        const payload: Record<string, unknown> = { full_name: form.full_name.trim(), role: form.role }
        if (form.password.trim()) payload.password = form.password
        await adminApi.updateUser(editUser.id, payload)
      } else {
        await adminApi.createUser({
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          password: form.password,
          password_confirm: form.password,
          role: form.role,
        })
      }
      await fetchData()
      setModalOpen(false)
    } catch (error) {
      setFormError(getApiErrorMessage(error, t('adm_err_save')))
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(u: UserEntry) {
    const next = !u.is_active
    setUsers((prev) => prev.map((x) => x.id === u.id ? { ...x, is_active: next } : x))
    try {
      await adminApi.updateUser(u.id, { is_active: next })
    } catch {
      setUsers((prev) => prev.map((x) => x.id === u.id ? { ...x, is_active: u.is_active } : x))
    }
  }

  async function handleDelete(id: number) {
    try {
      await adminApi.deleteUser(id)
      setUsers((prev) => prev.filter((u) => u.id !== id))
      setDeleteId(null)
    } catch {
      setDeleteId(null)
    }
  }

  function toggleSelected(id: number) {
    setSelectedIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
  }

  function toggleSelectAll() {
    setSelectedIds((prev) => prev.length === filteredUsers.length ? [] : filteredUsers.map((u) => u.id))
  }

  async function runBulkAction(action: 'activate' | 'deactivate' | 'set_role' | 'reset_password') {
    if (selectedIds.length === 0) return
    setBulkLoading(action)
    try {
      await adminApi.bulkUserAction({
        action,
        user_ids: selectedIds,
        ...(action === 'set_role' ? { role: bulkRole } : {}),
      })
      await fetchData()
      setSelectedIds([])
    } finally {
      setBulkLoading(null)
    }
  }

  const filteredUsers = searchQuery
    ? users.filter((u) =>
        u.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : users

  return (
    <AppShell>
      <TopBar
        title={t('dash_title')}
        subtitle={t('dash_subtitle')}
        onSearch={setSearchQuery}
        actions={
          <div className="flex items-center gap-2">
            <AdminSearchWidget />
            <AdminNotificationsWidget />
            <Button variant="ghost" size="sm" onClick={fetchData} loading={loading}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('adm_refresh')}
            </Button>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto scroll-thin">
        <div className="px-6 py-6 max-w-7xl mx-auto space-y-6">

          <Tabs defaultValue="overview">
            <TabsList className="w-full justify-start gap-0.5 overflow-x-auto scroll-thin p-1.5 rounded-xl">
              <TabsTrigger value="overview"    className="shrink-0 gap-1.5 px-3"><LayoutDashboard className="h-4 w-4" />{t('adm_tab_overview')}</TabsTrigger>
              <TabsTrigger value="users"       className="shrink-0 gap-1.5 px-3"><Users className="h-4 w-4" />{t('adm_tab_users')}</TabsTrigger>
              <TabsTrigger value="jobs"        className="shrink-0 gap-1.5 px-3"><ListChecks className="h-4 w-4" />{t('adm_tab_jobs')}</TabsTrigger>
              <TabsTrigger value="review"      className="shrink-0 gap-1.5 px-3"><Inbox className="h-4 w-4" />{t('adm_tab_review')}</TabsTrigger>
              <TabsTrigger value="storage"     className="shrink-0 gap-1.5 px-3"><HardDrive className="h-4 w-4" />{t('adm_tab_storage')}</TabsTrigger>
              <TabsTrigger value="ai"          className="shrink-0 gap-1.5 px-3"><Sparkles className="h-4 w-4" />{t('adm_tab_ai')}</TabsTrigger>
              <TabsTrigger value="audit"       className="shrink-0 gap-1.5 px-3"><ScrollText className="h-4 w-4" />{t('adm_tab_audit')}</TabsTrigger>
              <TabsTrigger value="permissions" className="shrink-0 gap-1.5 px-3"><KeyRound className="h-4 w-4" />{t('adm_tab_permissions')}</TabsTrigger>
              <TabsTrigger value="projects"    className="shrink-0 gap-1.5 px-3"><KanbanSquare className="h-4 w-4" />{t('adm_tab_projects')}</TabsTrigger>
              <TabsTrigger value="reports"     className="shrink-0 gap-1.5 px-3"><BellRing className="h-4 w-4" />{t('adm_tab_reports')}</TabsTrigger>
            </TabsList>

            {/* ── Overview ─────────────────────────────────────────────── */}
            <TabsContent value="overview" className="mt-4 space-y-4">
              <DashboardHero activity={activity} />

              {/* Row 1 — gradient hero cards */}
              <OverviewHeroCards
                totalUsers={stats.total_users ?? 0}
                totalTemplates={stats.total_templates ?? 0}
                totalAssets={stats.total_assets ?? 0}
                totalProjects={stats.total_projects ?? 0}
              />

              {/* Row 2 — role breakdown + activity volume */}
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                <Card className="lg:col-span-2">
                  <CardContent className="pt-5 pb-4 h-full">
                    <RoleBreakdownPanel roles={stats.users_by_role ?? { admin: 0, editor: 0, designer: 0 }} />
                  </CardContent>
                </Card>
                <Card className="lg:col-span-3 h-80">
                  <CardContent className="pt-5 pb-4 h-full">
                    <ActivityBarChart data={chartData} title={t('adm_ov_cashflow')} />
                  </CardContent>
                </Card>
              </div>

              {/* Row 3 — system health + top active users */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <SystemHealthCard />
                <TopActiveUsers activity={activity} />
              </div>

              {/* Row 4 — recent activities table */}
              <RecentActivityTable items={activity} />
            </TabsContent>

            {/* ── Users ────────────────────────────────────────────────── */}
            <TabsContent value="users" className="mt-4 space-y-4">
              <Card>
                <CardHeader className="py-4 flex flex-row items-center justify-between">
                  <CardTitle>{t('adm_users_title')}</CardTitle>
                  <Button variant="accent" size="icon-sm" onClick={openCreate} aria-label="Create new user">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </CardHeader>
                <Separator />

                {selectedIds.length > 0 && (
                  <div className="flex items-center gap-2 flex-wrap px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--accent-dim)]">
                    <span className="text-xs font-semibold text-[var(--accent)]">
                      {selectedIds.length} {t('adm_bulk_selected')}
                    </span>
                    <Button variant="ghost" size="sm" loading={bulkLoading === 'activate'} onClick={() => runBulkAction('activate')}>
                      {t('adm_bulk_activate')}
                    </Button>
                    <Button variant="ghost" size="sm" loading={bulkLoading === 'deactivate'} onClick={() => runBulkAction('deactivate')}>
                      {t('adm_bulk_deactivate')}
                    </Button>
                    <div className="flex items-center gap-1.5">
                      <select value={bulkRole} onChange={(e) => setBulkRole(e.target.value)} className="input-base text-xs h-8 py-0">
                        <option value="editor">editor</option>
                        <option value="designer">designer</option>
                        <option value="admin">admin</option>
                      </select>
                      <Button variant="ghost" size="sm" loading={bulkLoading === 'set_role'} onClick={() => runBulkAction('set_role')}>
                        {t('adm_bulk_set_role')}
                      </Button>
                    </div>
                    <Button variant="ghost" size="sm" loading={bulkLoading === 'reset_password'} onClick={() => runBulkAction('reset_password')}>
                      {t('adm_bulk_reset_pw')}
                    </Button>
                  </div>
                )}

                <div className="max-h-[60vh] overflow-y-auto scroll-thin">
                  {filteredUsers.length === 0 && (
                    <p className="text-xs text-[var(--text-muted)] text-center py-10">{t('adm_no_users')}</p>
                  )}
                  {filteredUsers.length > 0 && (
                    <table className="w-full text-xs">
                      <thead className="sticky top-0 bg-[var(--bg-2)]">
                        <tr className="border-b border-[var(--border-subtle)]">
                          <th className="px-4 py-2.5 w-8">
                            <input
                              type="checkbox"
                              checked={selectedIds.length === filteredUsers.length && filteredUsers.length > 0}
                              onChange={toggleSelectAll}
                              className="accent-[var(--accent)]"
                            />
                          </th>
                          <th className="text-left px-2 py-2.5 font-semibold text-[var(--text-muted)]">{t('adm_full_name')}</th>
                          <th className="text-left px-2 py-2.5 font-semibold text-[var(--text-muted)]">{t('adm_role')}</th>
                          <th className="text-left px-2 py-2.5 font-semibold text-[var(--text-muted)]">{t('adm_last_login')}</th>
                          <th className="px-2 py-2.5"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUsers.map((u) => (
                          <tr key={u.id} className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-3)] group">
                            <td className="px-4 py-2.5">
                              <input
                                type="checkbox"
                                checked={selectedIds.includes(u.id)}
                                onChange={() => toggleSelected(u.id)}
                                className="accent-[var(--accent)]"
                              />
                            </td>
                            <td className="px-2 py-2.5">
                              <div className="flex items-center gap-2.5">
                                <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold ${
                                  u.is_active ? 'bg-[var(--bg-4)] text-[var(--text-secondary)]' : 'bg-[var(--bg-3)] text-[var(--text-muted)] opacity-50'
                                }`}>
                                  {u.full_name.split(' ').map((n) => n[0]).join('').slice(0,2).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <p className={`font-medium truncate leading-none ${u.is_active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] line-through'}`}>
                                    {u.full_name}
                                  </p>
                                  <p className="text-[var(--text-muted)] truncate mt-0.5">{u.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-2 py-2.5">
                              <Badge variant={ROLE_BADGE_MAP[u.role] ?? 'gold'} className="text-[10px]">{u.role}</Badge>
                            </td>
                            <td className="px-2 py-2.5 text-[var(--text-muted)] whitespace-nowrap">
                              {formatLastLogin(u.last_login, t('adm_never'))}
                            </td>
                            <td className="px-2 py-2.5">
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity justify-end">
                                <button
                                  onClick={() => setActivityUserId(u.id)}
                                  aria-label={`View activity for ${u.full_name}`}
                                  className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--accent)]/60 hover:text-[var(--accent)] hover:bg-[var(--accent-dim)] transition-colors"
                                >
                                  <Activity className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  onClick={() => toggleActive(u)}
                                  aria-label={u.is_active ? `Suspend ${u.full_name}` : `Activate ${u.full_name}`}
                                  className={`h-7 w-7 rounded-md flex items-center justify-center transition-colors ${
                                    u.is_active
                                      ? 'text-[var(--warning)] hover:bg-[var(--warning)]/10'
                                      : 'text-[var(--success)] hover:bg-[var(--success)]/10'
                                  }`}
                                >
                                  {u.is_active
                                    ? <ShieldOff   className="h-3 w-3" aria-hidden="true" />
                                    : <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                                  }
                                </button>
                                <button
                                  onClick={() => openEdit(u)}
                                  aria-label={`Edit ${u.full_name}`}
                                  className="h-7 w-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-4)] transition-colors"
                                >
                                  <Edit2 className="h-3 w-3" aria-hidden="true" />
                                </button>
                                {u.role !== 'admin' && (
                                  <button
                                    onClick={() => setDeleteId(u.id)}
                                    aria-label={`Delete ${u.full_name}`}
                                    className="h-7 w-7 rounded-md flex items-center justify-center text-red-400/50 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                                  >
                                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </Card>
            </TabsContent>

            {/* ── Jobs ─────────────────────────────────────────────────── */}
            <TabsContent value="jobs" className="mt-4">
              <JobsQueueTab />
            </TabsContent>

            {/* ── Review ───────────────────────────────────────────────── */}
            <TabsContent value="review" className="mt-4">
              <PendingReviewInbox />
            </TabsContent>

            {/* ── Storage ──────────────────────────────────────────────── */}
            <TabsContent value="storage" className="mt-4">
              <StorageInsights />
            </TabsContent>

            {/* ── AI Usage ─────────────────────────────────────────────── */}
            <TabsContent value="ai" className="mt-4 space-y-4">
              <AIUsageSection />
              <AIQuotaPanel />
            </TabsContent>

            {/* ── Audit ────────────────────────────────────────────────── */}
            <TabsContent value="audit" className="mt-4">
              <AuditLogExplorer />
            </TabsContent>

            {/* ── Permissions ──────────────────────────────────────────── */}
            <TabsContent value="permissions" className="mt-4">
              <PermissionsPanel />
            </TabsContent>

            {/* ── Projects ─────────────────────────────────────────────── */}
            <TabsContent value="projects" className="mt-4">
              <ProjectKanban />
            </TabsContent>

            {/* ── Reports & Alerts ─────────────────────────────────────── */}
            <TabsContent value="reports" className="mt-4">
              <ReportsAlerts />
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* ── User Activity Drawer ──────────────────────────────────────────── */}
      <UserActivityDrawer
        userId={activityUserId}
        onClose={() => setActivityUserId(null)}
      />

      {/* ── Create / Edit User Modal ───────────────────────────────────────── */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[var(--overlay-bg)] backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }}
              className="w-full max-w-md bg-[var(--bg-2)] border border-[var(--border-default)] rounded-2xl shadow-elevated overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {editUser ? t('adm_edit_user') : t('adm_create_user')}
                </h2>
                <button onClick={() => setModalOpen(false)} aria-label="Close dialog" className="icon-btn rounded-md" style={{ minWidth:'28px', minHeight:'28px' }}>
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] font-semibold mb-1.5">{t('adm_full_name')}</label>
                  <input
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className="input-base w-full"
                    placeholder="Sara Mahmoudi"
                  />
                </div>

                {!editUser && (
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] font-semibold mb-1.5">{t('auth_email')}</label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="input-base w-full"
                      placeholder="sara@mpp.com"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] font-semibold mb-1.5">
                    {editUser ? `${t('new_pw')} ${t('keep_pw')}` : t('auth_password')}
                  </label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="input-base w-full pr-10"
                      placeholder={editUser ? '••••••••' : t('pw_ph')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 icon-btn rounded-md"
                      style={{ minWidth:'28px', minHeight:'28px' }}
                    >
                      {showPass
                        ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        : <Eye    className="h-3.5 w-3.5" aria-hidden="true" />
                      }
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] font-semibold mb-1.5">{t('adm_role')}</label>
                  <div className="flex gap-2">
                    {(['editor', 'designer', 'admin'] as const).map((r) => (
                      <button
                        key={r}
                        onClick={() => setForm({ ...form, role: r })}
                        className={`flex-1 py-2 rounded-lg border text-xs font-medium capitalize transition-all ${
                          form.role === r
                            ? 'border-[var(--accent)] bg-[var(--accent-dim)] text-[var(--accent)]'
                            : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-default)]'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                {formError && (
                  <p role="alert" className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                    {formError}
                  </p>
                )}
              </div>

              <div className="flex gap-3 px-5 pb-5">
                <Button variant="ghost" className="flex-1" onClick={() => setModalOpen(false)}>{t('cancel')}</Button>
                <Button variant="accent" className="flex-1" loading={saving} onClick={handleSave}
                  disabled={!form.full_name.trim() || (!editUser && (!form.email.trim() || !form.password))}>
                  <Check className="h-3.5 w-3.5" />
                  {editUser ? t('save') : t('adm_create_user')}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Delete Confirm ─────────────────────────────────────────────────── */}
      <AnimatePresence>
        {deleteId !== null && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[var(--overlay-bg)] backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setDeleteId(null)}
          >
            <motion.div
              initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }}
              className="w-full max-w-sm bg-[var(--bg-2)] border border-[var(--border-default)] rounded-2xl p-6 shadow-elevated"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-10 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-4">
                <Trash2 className="h-4 w-4 text-red-400" />
              </div>
              <h3 className="text-sm font-bold text-[var(--text-primary)] text-center mb-1">{t('adm_del_user')}</h3>
              <p className="text-xs text-[var(--text-muted)] text-center mb-5">{t('adm_del_confirm')}</p>
              <div className="flex gap-3">
                <Button variant="ghost" className="flex-1" onClick={() => setDeleteId(null)}>{t('cancel')}</Button>
                <Button variant="danger" className="flex-1" onClick={() => handleDelete(deleteId!)}>{t('delete')}</Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  )
}
