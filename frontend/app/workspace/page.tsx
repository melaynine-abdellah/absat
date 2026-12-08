'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Layers, Grid3X3, LayoutList, SlidersHorizontal } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { TopBar } from '@/components/layout/TopBar'
import { TemplateCard } from '@/components/workspace/TemplateCard'
import { ProjectWizard } from '@/components/workspace/ProjectWizard'
import { TemplateCreateWizard } from '@/components/workspace/TemplateCreateWizard'
import { DashboardOverview } from '@/components/workspace/DashboardOverview'
import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { templatesApi } from '@/lib/api'
import { getUser } from '@/lib/auth'
import { useTranslation } from '@/lib/i18n'

interface Template {
  id:            number
  title:         string
  template_type: string
  description?:  string
  thumbnail?:    string
  usage_count:   number
  created_by?:   { full_name: string }
  status?:       string
  updated_at?:   string
}

const TAB_VALUES = ['all', 'news_image', 'social_post', 'video'] as const

const DEMO_TEMPLATES: Template[] = [
  { id: 1, title: 'Tesri7 Al-Akhbar',   template_type: 'news_image',  description: 'News statement overlay with branded header', usage_count: 48, status: 'published' },
  { id: 2, title: 'Tesri7 (Standard)',   template_type: 'news_image',  description: 'Standard statement template with logo', usage_count: 32, status: 'published' },
  { id: 3, title: '3ajil — Breaking',    template_type: 'news_image',  description: 'Breaking news urgent template', usage_count: 67, status: 'draft' },
  { id: 4, title: 'Instagram Story',     template_type: 'social_post', description: 'Vertical story format 9:16', usage_count: 21, status: 'pending_review' },
  { id: 5, title: 'Twitter/X Post',      template_type: 'social_post', description: 'Square format for social platforms', usage_count: 15, status: 'draft' },
  { id: 6, title: 'News Intro Sequence', template_type: 'video',       description: '10s animated news intro', usage_count: 9, status: 'published' },
]

const gridVariants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.04, delayChildren: 0.05 } },
}
const cardVariants = {
  hidden:  { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.22 } },
}

type StatusGroupDef = {
  status: string
  dotClass: string
  labelKey: string
}
const STATUS_GROUPS: StatusGroupDef[] = [
  { status: 'published',      dotClass: 'bg-[var(--success)]',    labelKey: 'pub_status_published' },
  { status: 'pending_review', dotClass: 'bg-[var(--accent)]',            labelKey: 'pub_status_pending'   },
  { status: 'draft',          dotClass: 'bg-[var(--text-muted)]', labelKey: 'pub_status_draft'     },
]

export default function WorkspacePage() {
  const { t } = useTranslation()
  const router = useRouter()
  const [templates, setTemplates]           = useState<Template[]>([])
  const [loading, setLoading]               = useState(true)
  const [activeTab, setActiveTab]           = useState('all')
  const [wizardOpen, setWizardOpen]         = useState(false)
  const [createTemplateOpen, setCreateTemplateOpen] = useState(false)
  const [viewMode, setViewMode]             = useState<'grid' | 'list'>('grid')
  const [user, setUser]                     = useState<ReturnType<typeof getUser>>(null)

  const canCreate = user?.role === 'designer' || user?.role === 'admin'
  const isDesigner = canCreate

  useEffect(() => { setUser(getUser()) }, [])

  useEffect(() => {
    const currentUser = getUser()
    const params = currentUser?.role === 'editor' ? { status: 'published' } : undefined
    templatesApi
      .list(params)
      .then((res) => setTemplates(res.data?.results ?? res.data ?? DEMO_TEMPLATES))
      .catch(() => setTemplates(DEMO_TEMPLATES))
      .finally(() => setLoading(false))
  }, [])

  const filtered =
    activeTab === 'all'
      ? templates
      : templates.filter((tmpl) => tmpl.template_type === activeTab)

  function handleUseTemplate(template: Template) {
    // Video templates open in the video editor (loaded by id) so the user can
    // customise and export a video; other types go through the project wizard.
    if (template.template_type === 'video') {
      router.push(`/video-editor?template=${template.id}`)
      return
    }
    setWizardOpen(true)
  }

  const showGroups = isDesigner && activeTab === 'all' && !loading

  const statusGroups = showGroups
    ? STATUS_GROUPS.map((g) => ({
        ...g,
        templates: filtered.filter((tmpl) => (tmpl.status ?? 'draft') === g.status),
      })).filter((g) => g.templates.length > 0)
    : null

  return (
    <AppShell>
      <TopBar
        title={user?.full_name ? t('dash_hello', { name: user.full_name.split(' ')[0] }) : t('ws_title')}
        subtitle={
          templates.length === 1
            ? t('ws_sub_one')
            : t('ws_sub_many', { n: templates.length })
        }
        actions={
          <>
            {/* View mode toggle */}
            <div
              role="group"
              aria-label="View mode"
              className="flex items-center rounded-full p-1" style={{ background: 'var(--panel-bg)', border: '1px solid var(--panel-border)' }}
            >
              <button
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                className={`h-9 w-9 flex items-center justify-center rounded-full transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                }`}
              >
                <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                className={`h-9 w-9 flex items-center justify-center rounded-full transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {canCreate && (
              <Button variant="default" size="sm" onClick={() => setCreateTemplateOpen(true)}>
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                {t('new_template')}
              </Button>
            )}

            <Button variant="accent" onClick={() => setWizardOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('new_project')}
            </Button>
          </>
        }
      />

      {/* ── Main content ───────────────────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto scroll-thin">
        <div className="px-3 sm:px-6 pb-10 pt-1 max-w-[1500px] mx-auto">
          <DashboardOverview />
          <h2 className="text-[17px] mb-3">{t('dash_templates')}</h2>

          {/* Filter row */}
          <div className="mb-4 flex items-center justify-between gap-4">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList role="tablist" aria-label="Filter templates by type">
                {TAB_VALUES.map((value) => {
                  const label =
                    value === 'all'         ? t('all') :
                    value === 'news_image'  ? t('ws_tab_news') :
                    value === 'social_post' ? t('ws_tab_social') :
                                             t('nav_video')
                  const count = value === 'all'
                    ? templates.length
                    : templates.filter((tmpl) => tmpl.template_type === value).length
                  return (
                    <TabsTrigger key={value} value={value}>
                      {label}
                      <span
                        className="ml-1.5 text-[11px] tabular-nums text-[var(--text-muted)]"
                        aria-label={`${count} templates`}
                      >
                        {count}
                      </span>
                    </TabsTrigger>
                  )
                })}
              </TabsList>
            </Tabs>

            <button className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors px-2.5 py-2 rounded-lg hover:bg-[var(--bg-3)] min-h-[36px]">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              {t('sort')}
            </button>
          </div>

          {/* Loading skeletons */}
          {loading && (
            <div
              role="status"
              aria-label="Loading templates"
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3"
            >
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="rounded-2xl overflow-hidden bg-[var(--bg-2)] border border-[var(--border-subtle)]">
                  <div className="skeleton" style={{ height: 168 }} />
                  <div className="p-3.5 space-y-2.5">
                    <div className="skeleton h-4 w-3/4 rounded-lg" />
                    <div className="skeleton h-3 w-1/2 rounded" />
                    <div className="skeleton h-2.5 w-1/3 rounded" />
                  </div>
                </div>
              ))}
              <span className="sr-only">Loading templates, please wait…</span>
            </div>
          )}

          {/* Status-grouped view (designers, all tab) */}
          {!loading && showGroups && statusGroups && statusGroups.length > 0 && (
            <div className="space-y-10">
              {statusGroups.map((group) => (
                <section key={group.status} aria-label={t(group.labelKey as Parameters<typeof t>[0])}>
                  <div className="ws-section-header">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${group.dotClass}`} aria-hidden="true" />
                    <h2>{t(group.labelKey as Parameters<typeof t>[0])}</h2>
                    <span
                      className="text-xs text-[var(--text-muted)] tabular-nums shrink-0"
                      aria-label={`${group.templates.length} templates`}
                    >
                      {group.templates.length}
                    </span>
                    <div className="divider-line" aria-hidden="true" />
                  </div>

                  <AnimatePresence>
                    <motion.div
                      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3"
                      variants={gridVariants}
                      initial="hidden"
                      animate="visible"
                    >
                      {group.templates.map((template) => (
                        <motion.div key={template.id} variants={cardVariants}>
                          <TemplateCard template={template} onUse={handleUseTemplate} />
                        </motion.div>
                      ))}
                    </motion.div>
                  </AnimatePresence>
                </section>
              ))}
            </div>
          )}

          {/* Flat grid (editor view or type-filtered) */}
          {!loading && !showGroups && filtered.length > 0 && (
            <AnimatePresence>
              <motion.div
                className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3"
                variants={gridVariants}
                initial="hidden"
                animate="visible"
              >
                {filtered.map((template) => (
                  <motion.div key={template.id} variants={cardVariants}>
                    <TemplateCard template={template} onUse={handleUseTemplate} />
                  </motion.div>
                ))}
              </motion.div>
            </AnimatePresence>
          )}

          {/* Empty state */}
          {!loading && filtered.length === 0 && (
            <EmptyState
              icon={<Layers className="h-8 w-8" aria-hidden="true" />}
              title={activeTab === 'all' ? t('ws_empty_title') : t('ws_empty_cat')}
              description={canCreate ? t('ws_empty_designer') : t('ws_empty_editor')}
              action={
                canCreate
                  ? { label: t('ws_create'), onClick: () => setCreateTemplateOpen(true) }
                  : undefined
              }
            />
          )}

        </div>
      </main>

      <ProjectWizard open={wizardOpen} onClose={() => setWizardOpen(false)} />
      <TemplateCreateWizard open={createTemplateOpen} onClose={() => setCreateTemplateOpen(false)} />
    </AppShell>
  )
}
