'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, RefreshCw, ChevronDown, Layers,
  CheckCircle2, XCircle, Clock, Archive,
  Pencil, Play, CalendarDays, BarChart2,
  Eye, SlidersHorizontal, LayoutGrid, List as ListIcon, ArrowUpDown,
  Trash2, StickyNote, MessageSquare, AlertTriangle,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { TopBar } from '@/components/layout/TopBar'
import { Button } from '@/components/ui/button'
import { TemplateThumbnail } from '@/components/workspace/TemplateThumbnail'
import { templatesApi } from '@/lib/api'
import { useTranslation, type DictKey } from '@/lib/i18n'
import { formatRelative, cn } from '@/lib/utils'

interface TemplateUser {
  id: number
  full_name: string
  email: string
  role: string
}

interface Template {
  id: number
  title: string
  description: string
  template_type: 'news_image' | 'social_post' | 'video'
  status: 'draft' | 'pending_review' | 'published' | 'archived'
  thumbnail: string | null
  review_note?: string
  template_data?: { elements?: unknown[]; bgColor?: string; canvas?: { width: number; height: number } } | null
  usage_count: number
  tags: string
  tags_list: string[]
  created_by: number | null
  created_by_detail: TemplateUser | null
  approved_by: number | null
  approved_by_detail: TemplateUser | null
  approved_at: string | null
  created_at: string
  updated_at: string
}

const STATUS_CONFIG = {
  draft:          { label: 'adm_status_draft' as DictKey, color: 'text-[var(--text-muted)]',  bg: 'bg-[var(--bg-4)]',      icon: Clock       },
  pending_review: { label: 'adm_tmpl_pending_lbl' as DictKey, color: 'text-[var(--accent)]', bg: 'bg-[var(--accent-dim)]',      icon: Clock       },
  published:      { label: 'adm_status_published' as DictKey, color: 'text-[var(--text-primary)]',             bg: 'bg-[rgba(var(--fg-rgb),0.07)]',       icon: CheckCircle2 },
  archived:       { label: 'adm_status_archived' as DictKey, color: 'text-[var(--text-muted)]',  bg: 'bg-[var(--bg-4)]',      icon: Archive     },
}

const TYPE_CONFIG = {
  news_image:  { label: 'adm_tmpl_type_news' as DictKey, color: 'text-[var(--text-secondary)]',   bg: 'bg-[rgba(var(--fg-rgb),0.07)]'   },
  social_post: { label: 'adm_tmpl_type_social' as DictKey, color: 'text-[var(--text-secondary)]', bg: 'bg-[rgba(var(--fg-rgb),0.07)]' },
  video:       { label: 'adm_tmpl_type_video' as DictKey, color: 'text-[var(--text-secondary)]',   bg: 'bg-[rgba(var(--fg-rgb),0.07)]'   },
}

const STATUS_OPTIONS = [
  { value: '',               label: 'adm_tmpl_all_status' as DictKey },
  { value: 'draft',          label: 'adm_status_draft' as DictKey },
  { value: 'pending_review', label: 'adm_tmpl_pending_lbl' as DictKey },
  { value: 'published',      label: 'adm_status_published' as DictKey },
  { value: 'archived',       label: 'adm_status_archived' as DictKey },
]

const TYPE_OPTIONS = [
  { value: '',            label: 'adm_tmpl_all_types' as DictKey },
  { value: 'news_image',  label: 'adm_tmpl_type_news' as DictKey },
  { value: 'social_post', label: 'adm_tmpl_type_social' as DictKey },
  { value: 'video',       label: 'adm_tmpl_type_video' as DictKey },
]

function Select({
  value, onChange, options,
}: { value: string; onChange: (v: string) => void; options: { value: string; label: DictKey }[] }) {
  const { t } = useTranslation()
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none ps-3 pe-8 py-2 rounded-xl text-sm font-light transition-colors cursor-pointer"
        style={{
          background:   'rgba(var(--fg-rgb),0.04)',
          border:       '1px solid rgba(var(--fg-rgb),0.08)',
          color:        'rgba(var(--fg-rgb),0.70)',
          outline:      'none',
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} style={{ background: 'var(--bg-2)' }}>
            {t(o.label)}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute end-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 opacity-40" />
    </div>
  )
}

function StatusBadge({ status }: { status: Template['status'] }) {
  const { t } = useTranslation()
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft
  const Icon = cfg.icon
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${cfg.color} ${cfg.bg}`}>
      <Icon className="h-3 w-3" />
      {t(cfg.label)}
    </span>
  )
}

function TypeBadge({ type }: { type: Template['template_type'] }) {
  const { t } = useTranslation()
  const cfg = TYPE_CONFIG[type] ?? TYPE_CONFIG.news_image
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${cfg.color} ${cfg.bg}`}>
      {t(cfg.label)}
    </span>
  )
}

function UserChip({ user, label }: { user: TemplateUser | null; label: string }) {
  if (!user) return <span className="text-xs text-[var(--text-muted)]">—</span>
  const initials = user.full_name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[11px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">{label}</span>
      <div className="flex items-center gap-1.5">
        <div
          className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0"
          style={{ background: 'rgba(var(--accent-rgb),0.15)', color: 'var(--accent)' }}
          aria-hidden="true"
        >
          {initials}
        </div>
        <span className="text-xs text-[var(--text-primary)] truncate max-w-[100px]">{user.full_name}</span>
      </div>
    </div>
  )
}

export default function AdminTemplatesPage() {
  const router = useRouter()
  const { t } = useTranslation()

  const [templates,   setTemplates]   = useState<Template[]>([])
  const [loading,     setLoading]     = useState(true)
  const [actioningId, setActioningId] = useState<number | null>(null)
  const [search,      setSearch]      = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter,   setTypeFilter]   = useState('')
  const [expandedId,   setExpandedId]   = useState<number | null>(null)
  const [view,         setView]         = useState<'grid' | 'list'>('grid')
  const [sortBy,       setSortBy]       = useState<'recent' | 'used' | 'name'>('recent')
  const [deleteTarget, setDeleteTarget] = useState<Template | null>(null)
  const [deleting,     setDeleting]     = useState(false)
  const [noteTarget,   setNoteTarget]   = useState<Template | null>(null)
  const [noteText,     setNoteText]     = useState('')
  const [savingNote,   setSavingNote]   = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params: Record<string, string> = {}
      if (statusFilter) params.status        = statusFilter
      if (typeFilter)   params.template_type = typeFilter
      const res = await templatesApi.list(params)
      setTemplates(res.data.results ?? res.data)
    } catch {
      // silent
    } finally {
      setLoading(false)
    }
  }, [statusFilter, typeFilter])

  useEffect(() => { load() }, [load])

  async function handleAction(id: number, action: 'approve' | 'reject') {
    setActioningId(id)
    try {
      if (action === 'approve') await templatesApi.approve(id)
      else                      await templatesApi.reject(id)
      await load()
    } catch {
      // silent
    } finally {
      setActioningId(null)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await templatesApi.remove(deleteTarget.id)
      setTemplates((prev) => prev.filter((x) => x.id !== deleteTarget.id))
      setDeleteTarget(null)
    } catch {
      // silent
    } finally {
      setDeleting(false)
    }
  }

  function openNote(tmpl: Template) {
    setNoteTarget(tmpl)
    setNoteText(tmpl.review_note ?? '')
  }

  async function handleSaveNote() {
    if (!noteTarget) return
    setSavingNote(true)
    try {
      await templatesApi.note(noteTarget.id, noteText.trim())
      setTemplates((prev) => prev.map((x) => x.id === noteTarget.id ? { ...x, review_note: noteText.trim() } : x))
      setNoteTarget(null)
    } catch {
      // silent
    } finally {
      setSavingNote(false)
    }
  }

  const filtered = templates.filter((t) =>
    !search ||
    t.title.toLowerCase().includes(search.toLowerCase()) ||
    t.description.toLowerCase().includes(search.toLowerCase()) ||
    (t.created_by_detail?.full_name ?? '').toLowerCase().includes(search.toLowerCase())
  )

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'used') return b.usage_count - a.usage_count
    if (sortBy === 'name') return a.title.localeCompare(b.title)
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  })

  function editorHref(tmpl: Template) {
    return tmpl.template_type === 'video'
      ? `/video-editor?template=${tmpl.id}`
      : `/editor?template=${tmpl.id}&type=${tmpl.template_type}&name=${encodeURIComponent(tmpl.title)}`
  }

  const counts = {
    total:     templates.length,
    published: templates.filter((t) => t.status === 'published').length,
    pending:   templates.filter((t) => t.status === 'pending_review').length,
    draft:     templates.filter((t) => t.status === 'draft').length,
  }

  return (
    <AppShell>
      <TopBar
        title={t('adm_tmpl_title')}
        subtitle={t('adm_tmpl_subtitle')}
        showSearch={false}
        actions={
          <Button variant="ghost" size="sm" onClick={load} className="flex items-center gap-2">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t('adm_refresh')}
          </Button>
        }
      />

      <main className="flex-1 overflow-y-auto scroll-thin">
        <div className="px-6 py-5 max-w-7xl mx-auto w-full">

        {/* ── Stats strip ────────────────────────────────────────────── */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          {[
            { label: 'adm_storage_total' as DictKey, value: counts.total,     color: 'text-[var(--text-primary)]', bg: 'bg-[var(--bg-3)]'   },
            { label: 'adm_status_published' as DictKey, value: counts.published, color: 'text-[var(--text-primary)]',              bg: 'bg-[rgba(var(--fg-rgb),0.07)]'    },
            { label: 'adm_tmpl_pending_lbl' as DictKey, value: counts.pending, color: 'text-[var(--accent)]', bg: 'bg-[var(--accent-dim)]' },
            { label: 'adm_status_draft' as DictKey, value: counts.draft,    color: 'text-[var(--text-muted)]',    bg: 'bg-[var(--bg-3)]'  },
          ].map((s) => (
            <div
              key={s.label}
              className={`rounded-2xl px-5 py-4 ${s.bg}`}
              style={{ border: '1px solid rgba(var(--fg-rgb),0.05)' }}
            >
              <p className="text-xs text-[var(--text-muted)] mb-1">{t(s.label)}</p>
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        {/* ── Filters ────────────────────────────────────────────────── */}
        <div
          className="flex items-center gap-3 mb-6 p-4 rounded-2xl"
          style={{ background: 'var(--bg-2)', border: '1px solid rgba(var(--fg-rgb),0.05)' }}
        >
          <SlidersHorizontal className="h-4 w-4 text-[var(--text-muted)] shrink-0" />

          {/* Search */}
          <div role="search" className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('search')}
              aria-label="Search templates"
              className="w-full pl-9 pr-3 py-2 rounded-xl text-sm font-light bg-transparent transition-colors min-h-[40px]"
              style={{
                background: 'rgba(var(--fg-rgb),0.04)',
                border:     '1px solid rgba(var(--fg-rgb),0.08)',
                color:      'var(--text-secondary)',
                outline:    'none',
              }}
            />
          </div>

          <Select value={statusFilter} onChange={setStatusFilter} options={STATUS_OPTIONS} />
          <Select value={typeFilter}   onChange={setTypeFilter}   options={TYPE_OPTIONS}   />

          <div className="ms-auto flex items-center gap-3">
            {/* Sort */}
            <div className="flex items-center gap-1.5">
              <ArrowUpDown className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
              <Select
                value={sortBy}
                onChange={(v) => setSortBy(v as 'recent' | 'used' | 'name')}
                options={[
                  { value: 'recent', label: 'adm_tmpl_sort_recent' as DictKey },
                  { value: 'used',   label: 'adm_tmpl_sort_used' as DictKey   },
                  { value: 'name',   label: 'adm_tmpl_sort_name' as DictKey   },
                ]}
              />
            </div>

            {/* View toggle */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[var(--bg-3)] border border-[var(--border-subtle)]">
              <button
                onClick={() => setView('grid')}
                aria-label="Grid view"
                className={cn('h-7 w-7 rounded-lg flex items-center justify-center transition-colors',
                  view === 'grid' ? 'bg-[var(--bg-1)] text-[var(--accent)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]')}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setView('list')}
                aria-label="List view"
                className={cn('h-7 w-7 rounded-lg flex items-center justify-center transition-colors',
                  view === 'list' ? 'bg-[var(--bg-1)] text-[var(--accent)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]')}
              >
                <ListIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* ── Table ──────────────────────────────────────────────────── */}
        {loading ? (
          <div role="status" aria-label="Loading templates" className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton h-20 rounded-2xl" />
            ))}
            <span className="sr-only">Loading templates, please wait…</span>
          </div>
        ) : sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <Layers className="h-10 w-10 text-[var(--text-muted)] opacity-30" />
            <p className="text-sm text-[var(--text-muted)]">{t('adm_tmpl_none')}</p>
          </div>
        ) : view === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            <AnimatePresence initial={false}>
              {sorted.map((tmpl, idx) => {
                const isActioning = actioningId === tmpl.id
                const isPending = tmpl.status === 'pending_review'
                const typeCfg = TYPE_CONFIG[tmpl.template_type] ?? TYPE_CONFIG.news_image
                const initials = tmpl.created_by_detail?.full_name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
                return (
                  <motion.div
                    key={tmpl.id}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.22, delay: idx * 0.02 }}
                    className="template-card tpl-card group flex flex-col"
                  >
                    {/* Preview */}
                    <div className="tpl-gray relative overflow-hidden" style={{ height: 150 }}>
                      {tmpl.thumbnail ? (
                        <img src={tmpl.thumbnail} alt={tmpl.title} className="w-full h-full object-cover" />
                      ) : tmpl.template_data?.canvas?.width && tmpl.template_data?.elements?.length ? (
                        <TemplateThumbnail data={tmpl.template_data} />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center" style={{ background: 'var(--bg-3)' }}>
                          <Layers className="h-7 w-7 text-[var(--text-muted)] opacity-30" />
                        </div>
                      )}

                      {/* Status badge overlay */}
                      <div className="absolute top-2.5 right-2.5 z-10">
                        <StatusBadge status={tmpl.status} />
                      </div>

                      {/* Top-left: note indicator + quick actions (hover) */}
                      <div className="absolute top-2.5 left-2.5 z-30 flex items-center gap-1.5">
                        {tmpl.review_note && (
                          <span title={tmpl.review_note} className="flex items-center justify-center h-6 w-6 rounded-lg bg-[var(--accent-dim)] text-white shadow-sm">
                            <MessageSquare className="h-3 w-3" />
                          </span>
                        )}
                        <button
                          onClick={() => openNote(tmpl)}
                          title={t('adm_tmpl_note')}
                          className="h-6 w-6 rounded-lg flex items-center justify-center bg-black/45 text-white/90 hover:bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <StickyNote className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(tmpl)}
                          title={t('adm_tmpl_delete')}
                          className="h-6 w-6 rounded-lg flex items-center justify-center bg-black/45 text-red-300 hover:bg-red-500/80 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>

                      {/* Hover action overlay (Netflix-style) */}
                      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[rgba(0,0,0,0.55)] opacity-0 group-hover:opacity-100 transition-opacity duration-200 backdrop-blur-[2px]">
                        {isPending ? (
                          <div className="flex items-center gap-2">
                            <Button variant="ghost" disabled={isActioning} onClick={() => handleAction(tmpl.id, 'reject')}
                              className="h-8 px-3 text-xs text-red-300 hover:text-red-200 bg-red-500/20 hover:bg-red-500/30">
                              <XCircle className="h-3.5 w-3.5" />{t('adm_reject')}
                            </Button>
                            <Button variant="ghost" loading={isActioning} onClick={() => handleAction(tmpl.id, 'approve')}
                              className="h-8 px-3 text-xs text-[var(--text-primary)] hover:text-[var(--text-primary)] bg-[rgba(var(--fg-rgb),0.07)] hover:bg-[rgba(var(--fg-rgb),0.07)]">
                              <CheckCircle2 className="h-3.5 w-3.5" />{t('adm_approve')}
                            </Button>
                          </div>
                        ) : (
                          <>
                            <Button variant="accent" size="sm" onClick={() => router.push(editorHref(tmpl))}>
                              <Pencil className="h-3.5 w-3.5" />{t('adm_tmpl_edit')}
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => router.push('/workspace')}
                              className="text-white/80 hover:text-white hover:bg-white/10">
                              <Play className="h-3.5 w-3.5" />{t('adm_tmpl_use')}
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Info */}
                    <div className="p-3.5 flex flex-col gap-2 flex-1">
                      <div className="flex items-start gap-2">
                        <h3 dir="auto" style={{ unicodeBidi: 'plaintext' }} className="flex-1 text-sm font-semibold text-[var(--text-primary)] leading-snug truncate">
                          {tmpl.title}
                        </h3>
                        <span className={cn('shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium', typeCfg.color, typeCfg.bg)}>
                          {t(typeCfg.label)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mt-auto pt-2 border-t border-[var(--border-subtle)]">
                        {tmpl.created_by_detail && (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <div className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0"
                              style={{ background: 'rgba(var(--accent-rgb),0.15)', color: 'var(--accent)' }}>
                              {initials}
                            </div>
                            <span className="text-[11px] text-[var(--text-muted)] truncate">{tmpl.created_by_detail.full_name}</span>
                          </div>
                        )}
                        <div className="ms-auto flex items-center gap-3 shrink-0">
                          <span className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                            <BarChart2 className="h-3 w-3" />{tmpl.usage_count}
                          </span>
                          <span className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                            <CalendarDays className="h-3 w-3" />{formatRelative(tmpl.created_at)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>
        ) : (
          <div className="space-y-2">
            <AnimatePresence initial={false}>
              {sorted.map((tmpl, idx) => {
                const isExpanded = expandedId === tmpl.id
                const isActioning = actioningId === tmpl.id
                const isPending = tmpl.status === 'pending_review'

                return (
                  <motion.div
                    key={tmpl.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18, delay: idx * 0.025 }}
                    className="rounded-2xl overflow-hidden"
                    style={{
                      background: isPending
                        ? 'rgba(251,146,60,0.04)'
                        : 'var(--bg-2)',
                      border: isPending
                        ? '1px solid rgba(251,146,60,0.18)'
                        : '1px solid rgba(var(--fg-rgb),0.05)',
                    }}
                  >
                    {/* ── Main row ── */}
                    <div className="flex items-center gap-4 p-4">

                      {/* Thumbnail */}
                      <div
                        className="w-14 h-14 rounded-xl shrink-0 overflow-hidden flex items-center justify-center"
                        style={{ background: 'var(--bg-3)', border: '1px solid rgba(var(--fg-rgb),0.06)' }}
                      >
                        {tmpl.thumbnail ? (
                          <img
                            src={tmpl.thumbnail}
                            alt={tmpl.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Layers className="h-5 w-5 text-[var(--text-muted)] opacity-40" />
                        )}
                      </div>

                      {/* Title + meta */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {tmpl.title}
                          </span>
                          <TypeBadge   type={tmpl.template_type} />
                          <StatusBadge status={tmpl.status}      />
                        </div>
                        {tmpl.description && (
                          <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate max-w-lg">
                            {tmpl.description}
                          </p>
                        )}
                        {tmpl.tags_list.length > 0 && (
                          <div className="flex gap-1 mt-1 flex-wrap">
                            {tmpl.tags_list.map((tag) => (
                              <span
                                key={tag}
                                className="text-[11px] px-1.5 py-0.5 rounded-full"
                                style={{ background: 'rgba(var(--accent-rgb),0.10)', color: 'var(--accent)' }}
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Usage */}
                      <div className="flex items-center gap-1.5 shrink-0 px-3">
                        <BarChart2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        <span className="text-sm font-semibold text-[var(--text-primary)]">{tmpl.usage_count}</span>
                        <span className="text-xs text-[var(--text-muted)]">uses</span>
                      </div>

                      {/* Date */}
                      <div className="flex items-center gap-1.5 shrink-0 px-3">
                        <CalendarDays className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        <span className="text-xs text-[var(--text-muted)]">{formatRelative(tmpl.created_at)}</span>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 shrink-0">
                        {isPending && (
                          <>
                            <Button
                              variant="ghost"
                              disabled={isActioning}
                              onClick={() => handleAction(tmpl.id, 'reject')}
                              className="h-8 px-3 text-xs text-red-400 hover:text-red-300 hover:bg-red-400/10"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              {t('adm_reject')}
                            </Button>
                            <Button
                              variant="ghost"
                              loading={isActioning}
                              onClick={() => handleAction(tmpl.id, 'approve')}
                              className="h-8 px-3 text-xs text-[var(--text-primary)] hover:text-[var(--text-primary)] hover:bg-[rgba(var(--fg-rgb),0.07)]"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {t('adm_approve')}
                            </Button>
                          </>
                        )}

                        <Button
                          variant="ghost"
                          onClick={() => router.push(`/editor?template=${tmpl.id}`)}
                          className="h-8 px-3 text-xs"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          {t('adm_tmpl_edit')}
                        </Button>

                        <Button
                          variant="ghost"
                          onClick={() => openNote(tmpl)}
                          title={t('adm_tmpl_note')}
                          className={cn('h-8 w-8 p-0 text-xs', tmpl.review_note && 'text-[var(--accent)]')}
                        >
                          <StickyNote className="h-3.5 w-3.5" />
                        </Button>

                        <Button
                          variant="ghost"
                          onClick={() => setDeleteTarget(tmpl)}
                          title={t('adm_tmpl_delete')}
                          className="h-8 w-8 p-0 text-xs text-red-400 hover:text-red-300 hover:bg-red-400/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>

                        <Button
                          variant="ghost"
                          onClick={() => setExpandedId(isExpanded ? null : tmpl.id)}
                          aria-label={isExpanded ? `Collapse ${tmpl.title}` : `Expand ${tmpl.title}`}
                          aria-expanded={isExpanded}
                          className="h-8 w-8 p-0 text-xs"
                        >
                          <Eye className={`h-3.5 w-3.5 transition-opacity ${isExpanded ? 'opacity-100 text-[var(--accent)]' : 'opacity-50'}`} aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    {/* ── Expanded detail row ── */}
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
                          className="overflow-hidden"
                        >
                          <div
                            className="flex items-start gap-8 px-6 py-4"
                            style={{ borderTop: '1px solid rgba(var(--fg-rgb),0.05)' }}
                          >
                            <UserChip user={tmpl.created_by_detail}  label={t('adm_tmpl_created_by')}  />
                            <UserChip user={tmpl.approved_by_detail} label={t('adm_tmpl_approved_by')} />

                            {tmpl.approved_at && (
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[11px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">
                                  Approuvé le
                                </span>
                                <time dateTime={tmpl.approved_at} className="text-xs text-[var(--text-primary)]">
                                  {new Date(tmpl.approved_at).toLocaleDateString('fr-FR', {
                                    day: '2-digit', month: 'short', year: 'numeric',
                                  })}
                                </time>
                              </div>
                            )}

                            <div className="flex flex-col gap-0.5">
                              <span className="text-[11px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">
                                ID
                              </span>
                              <span className="text-xs font-mono text-[var(--text-muted)]">#{tmpl.id}</span>
                            </div>

                            <div className="ml-auto">
                              <Button
                                variant="accent"
                                onClick={() => router.push(`/workspace`)}
                                className="h-8 px-4 text-xs gap-1.5"
                              >
                                <Play className="h-3 w-3" />
                                {t('adm_tmpl_use')}
                              </Button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>
        )}
        </div>
      </main>

      {/* ── Delete confirmation ─────────────────────────────────────── */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => !deleting && setDeleteTarget(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-[var(--bg-2)] border border-[var(--border-default)] shadow-elevated p-6"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-red-500/10 text-red-400 ring-1 ring-red-500/20 shrink-0">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">{t('adm_tmpl_delete_title')}</h3>
              </div>
              <p className="text-sm text-[var(--text-muted)] mb-1">{t('adm_tmpl_delete_confirm')}</p>
              <p dir="auto" style={{ unicodeBidi: 'plaintext' }} className="text-sm font-semibold text-[var(--text-primary)] mb-5 truncate">“{deleteTarget.title}”</p>
              <div className="flex items-center justify-end gap-2">
                <Button variant="ghost" disabled={deleting} onClick={() => setDeleteTarget(null)}>
                  {t('cancel')}
                </Button>
                <Button variant="ghost" loading={deleting} onClick={handleDelete}
                  className="text-white bg-red-500 hover:bg-red-600">
                  <Trash2 className="h-3.5 w-3.5" />{t('adm_tmpl_delete')}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Designer note editor ────────────────────────────────────── */}
      <AnimatePresence>
        {noteTarget && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => !savingNote && setNoteTarget(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-[var(--bg-2)] border border-[var(--border-default)] shadow-elevated p-6"
            >
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[var(--accent-dim)] text-[var(--accent)] ring-1 ring-[rgba(var(--accent-rgb),0.3)] shrink-0">
                  <StickyNote className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">{t('adm_tmpl_note_title')}</h3>
                  <p dir="auto" style={{ unicodeBidi: 'plaintext' }} className="text-xs text-[var(--text-muted)] truncate max-w-[280px]">{noteTarget.title}</p>
                </div>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-3 mb-2">{t('adm_tmpl_note_hint')}</p>
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                dir="auto"
                rows={4}
                placeholder={t('adm_tmpl_note_placeholder')}
                className="input-base w-full resize-none mb-5"
                style={{ unicodeBidi: 'plaintext' }}
              />
              <div className="flex items-center justify-end gap-2">
                <Button variant="ghost" disabled={savingNote} onClick={() => setNoteTarget(null)}>
                  {t('cancel')}
                </Button>
                <Button variant="accent" loading={savingNote} onClick={handleSaveNote}>
                  <CheckCircle2 className="h-3.5 w-3.5" />{t('adm_tmpl_note_save')}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  )
}
