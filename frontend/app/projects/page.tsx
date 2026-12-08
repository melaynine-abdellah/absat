'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  FolderOpen, Plus, Download, Trash2, ExternalLink,
  ImageIcon, Video, FileText, Clock, Search,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { TopBar } from '@/components/layout/TopBar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/shared/EmptyState'
import { ProjectWizard } from '@/components/workspace/ProjectWizard'
import { projectsApi } from '@/lib/api'
import { formatRelative } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

interface Project {
  id:           number
  name:         string
  description?: string
  status:       string
  template?:    { name: string; template_type: string }
  created_at:   string
  updated_at:   string
}

const DEMO_PROJECTS: Project[] = [
  { id: 1, name: 'Weekly Digest #42',         status: 'completed',  template: { name: 'Tesri7 Al-Akhbar',    template_type: 'news_image'  }, created_at: new Date(Date.now() - 2*86400000).toISOString(), updated_at: new Date(Date.now() - 86400000).toISOString()  },
  { id: 2, name: 'Tunisia Protests Coverage', status: 'in_progress', template: { name: '3ajil — Breaking',    template_type: 'news_image'  }, created_at: new Date(Date.now() - 86400000).toISOString(),  updated_at: new Date(Date.now() - 3600000).toISOString()   },
  { id: 3, name: 'Interview Highlights',      status: 'completed',  template: { name: 'News Intro Sequence', template_type: 'video'       }, created_at: new Date(Date.now() - 5*86400000).toISOString(), updated_at: new Date(Date.now() - 4*86400000).toISOString() },
  { id: 4, name: 'Social Campaign — Ramadan', status: 'draft',      template: { name: 'Instagram Story',     template_type: 'social_post' }, created_at: new Date(Date.now() - 3*86400000).toISOString(), updated_at: new Date(Date.now() - 3*86400000).toISOString() },
  { id: 5, name: 'Economy Report Transcript', status: 'completed',  template: { name: 'Twitter/X Post',      template_type: 'social_post' }, created_at: new Date(Date.now() - 7*86400000).toISOString(), updated_at: new Date(Date.now() - 6*86400000).toISOString() },
]

/**
 * The API returns projects with `title` / `template_detail`, but this page was
 * built around a `name` / `template.name` shape. Map the API response so the
 * rest of the component keeps working regardless of source.
 */
function normalizeProject(p: Record<string, unknown>): Project {
  const tmpl = p.template_detail as { title?: string; template_type?: string } | undefined
  return {
    id:          p.id as number,
    name:        (p.title ?? p.name ?? 'Untitled') as string,
    description: p.description as string | undefined,
    status:      (p.status ?? 'draft') as string,
    template:    tmpl
      ? { name: tmpl.title ?? '', template_type: tmpl.template_type ?? (p.content_type as string) ?? 'news_image' }
      : (p.template as Project['template']),
    created_at:  (p.created_at ?? new Date().toISOString()) as string,
    updated_at:  (p.updated_at ?? new Date().toISOString()) as string,
  }
}

const TYPE_ICON: Record<string, React.ReactNode> = {
  news_image:  <ImageIcon className="h-4 w-4" aria-hidden="true" />,
  social_post: <FileText  className="h-4 w-4" aria-hidden="true" />,
  video:       <Video     className="h-4 w-4" aria-hidden="true" />,
}

const STATUS_BADGE: Record<string, 'gold' | 'blue' | 'purple'> = {
  completed:   'blue',
  in_progress: 'gold',
  draft:       'purple',
}

const FILTER_OPTIONS = ['all', 'completed', 'in_progress', 'draft'] as const

const cardVariants = {
  hidden:  { opacity: 0, y: 12 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.06, duration: 0.35 } }),
}

export default function ProjectsPage() {
  const { t } = useTranslation()
  const [projects, setProjects] = useState<Project[]>([])
  const [loading,  setLoading]  = useState(true)
  const [filter,   setFilter]   = useState<string>('all')
  const [search,   setSearch]   = useState('')
  const [wizardOpen, setWizardOpen] = useState(false)

  useEffect(() => {
    projectsApi.list()
      .then((res) => {
        const rows = res.data?.results ?? res.data
        setProjects(Array.isArray(rows) ? rows.map(normalizeProject) : DEMO_PROJECTS)
      })
      .catch(() => setProjects(DEMO_PROJECTS))
      .finally(() => setLoading(false))
  }, [])

  const filtered = projects.filter((p) => {
    const matchStatus = filter === 'all' || p.status === filter
    const matchSearch = (p.name ?? '').toLowerCase().includes(search.toLowerCase())
    return matchStatus && matchSearch
  })

  function statusLabel(s: string) {
    if (s === 'in_progress') return t('st_in_progress')
    if (s === 'completed')   return t('st_completed')
    return t('st_draft')
  }

  return (
    <AppShell>
      <TopBar
        title={t('proj_title')}
        subtitle={projects.length === 1 ? t('proj_sub_one') : t('proj_sub_many', { n: projects.length })}
        showSearch={false}
        actions={
          <Button variant="accent" size="sm" onClick={() => setWizardOpen(true)}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('new_project')}
          </Button>
        }
      />

      <main className="flex-1 overflow-y-auto scroll-thin">
        <div className="px-6 py-5 max-w-7xl mx-auto space-y-5">

          {/* Filters + search */}
          <div className="flex items-center gap-3 flex-wrap">
            <div
              role="group"
              aria-label="Filter projects by status"
              className="flex items-center gap-1 bg-[var(--bg-2)] border border-[var(--border-subtle)] rounded-lg p-1"
            >
              {FILTER_OPTIONS.map((f) => {
                const label = f === 'all' ? t('all') : statusLabel(f)
                const active = filter === f
                return (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors min-h-[32px] ${
                      active
                        ? 'bg-[var(--bg-4)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>

            <div className="relative flex-1 max-w-xs">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('proj_search')}
                aria-label={t('proj_search')}
                className="input-base w-full pl-9"
                style={{ height: '40px' }}
              />
            </div>
          </div>

          {/* Loading skeletons */}
          {loading && (
            <div
              role="status"
              aria-label="Loading projects"
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="surface !rounded-xl p-5 space-y-3">
                  <div className="skeleton h-4 w-3/4 rounded" />
                  <div className="skeleton h-3 w-1/2 rounded" />
                  <div className="skeleton h-3 w-1/3 rounded" />
                </div>
              ))}
              <span className="sr-only">Loading projects, please wait…</span>
            </div>
          )}

          {/* Projects grid */}
          {!loading && filtered.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <AnimatePresence>
                {filtered.map((project, i) => (
                  <motion.article
                    key={project.id}
                    custom={i}
                    variants={cardVariants}
                    initial="hidden"
                    animate="visible"
                    exit={{ opacity: 0, scale: 0.97 }}
                    aria-label={project.name}
                    className="group surface surface-hover !rounded-xl p-5 cursor-pointer"
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-9 h-9 rounded-lg bg-[var(--bg-4)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)]"
                          aria-hidden="true"
                        >
                          {TYPE_ICON[project.template?.template_type ?? 'news_image']}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                            {project.name}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5">
                            {project.template?.name ?? t('no_template')}
                          </p>
                        </div>
                      </div>
                      <Badge variant={STATUS_BADGE[project.status] ?? 'gold'} className="text-xs shrink-0">
                        {statusLabel(project.status)}
                      </Badge>
                    </div>

                    {/* Timestamp */}
                    <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      <time dateTime={project.updated_at}>
                        {t('updated_lbl')} {formatRelative(project.updated_at)}
                      </time>
                    </div>

                    {/* Actions — always visible for keyboard users, visible on hover for mouse */}
                    <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[var(--border-subtle)] opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                      <Button variant="ghost" size="sm" className="flex-1 text-xs">
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        {t('open')}
                      </Button>
                      <Button variant="ghost" size="sm" className="flex-1 text-xs">
                        <Download className="h-3 w-3" aria-hidden="true" />
                        {t('export')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete ${project.name}`}
                        className="text-red-400/60 hover:text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </motion.article>
                ))}
              </AnimatePresence>
            </div>
          )}

          {!loading && filtered.length === 0 && (
            <EmptyState
              icon={<FolderOpen className="h-8 w-8" aria-hidden="true" />}
              title={search ? t('proj_no_match') : t('proj_empty_title')}
              description={search ? t('proj_no_match_desc') : t('proj_empty_desc')}
            />
          )}
        </div>
      </main>
      <ProjectWizard open={wizardOpen} onClose={() => setWizardOpen(false)} />
    </AppShell>
  )
}
