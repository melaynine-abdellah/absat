'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { UploadZone } from '@/components/shared/UploadZone'
import { Badge } from '@/components/ui/badge'
import { Check, ImageIcon, Share2, Video, ArrowRight, ArrowLeft, Sparkles, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { projectsApi, templatesApi } from '@/lib/api'
import { getUser } from '@/lib/auth'
import { useTranslation } from '@/lib/i18n'

interface Template { id: number; title: string; template_type: string }

interface ProjectWizardProps {
  open:    boolean
  onClose: () => void
}

type TemplateType = 'news_image' | 'social_post' | 'video'

const slideVariants = {
  enter: (dir: number) => ({
    x: dir > 0 ? 40 : -40,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
    transition: { duration: 0.25, ease: [0.4, 0, 0.2, 1] },
  },
  exit: (dir: number) => ({
    x: dir > 0 ? -40 : 40,
    opacity: 0,
    transition: { duration: 0.2 },
  }),
}

export function ProjectWizard({ open, onClose }: ProjectWizardProps) {
  const router  = useRouter()
  const { t }   = useTranslation()

  const STEPS = [t('wiz_s_type'), t('wiz_s_template'), t('wiz_s_details'), t('wiz_s_media'), t('wiz_s_launch')]

  const TYPE_OPTIONS: Array<{
    type:        TemplateType
    label:       string
    description: string
    icon:        React.ComponentType<{ className?: string }>
    badge:       'gold' | 'blue' | 'purple'
    accent:      string
  }> = [
    { type: 'news_image',  label: t('wiz_t_news'),   description: t('wiz_t_news_d'),   icon: ImageIcon, badge: 'gold',   accent: 'var(--accent)' },
    { type: 'social_post', label: t('wiz_t_social'),  description: t('wiz_t_social_d'), icon: Share2,    badge: 'blue',   accent: 'var(--text-secondary)' },
    { type: 'video',       label: t('nav_video'),     description: t('wiz_t_video_d'),  icon: Video,     badge: 'purple', accent: 'var(--text-muted)' },
  ]

  const [step,       setStep]       = useState(0)
  const [dir,        setDir]        = useState(1)
  const [selType,    setSelType]    = useState<TemplateType | null>(null)
  const [selTmpl,    setSelTmpl]    = useState<number | null>(null)
  const [name,       setName]       = useState('')
  const [desc,       setDesc]       = useState('')
  const [files,      setFiles]      = useState<File[]>([])
  const [loading,    setLoading]    = useState(false)
  const [templates,  setTemplates]  = useState<Template[]>([])
  const [tmplLoading, setTmplLoading] = useState(false)

  // Fetch fresh published templates every time the wizard opens
  useEffect(() => {
    if (!open) return
    setTmplLoading(true)
    const user = getUser()
    const params = user?.role === 'editor' ? { status: 'published' } : undefined
    templatesApi
      .list(params)
      .then((res) => setTemplates(res.data?.results ?? res.data ?? []))
      .catch(() => setTemplates([]))
      .finally(() => setTmplLoading(false))
  }, [open])

  const filteredTemplates = selType
    ? templates.filter((t) => t.template_type === selType)
    : templates

  function go(delta: number) {
    setDir(delta)
    setStep((s) => s + delta)
  }

  function canAdvance() {
    if (step === 0) return !!selType
    if (step === 1) return !tmplLoading && !!selTmpl
    if (step === 2) return name.trim().length >= 2
    return true
  }

  async function handleLaunch() {
    if (!name || !selType) return
    setLoading(true)

    // Build the editor URL — always navigate there regardless of project creation
    const editorUrl = selTmpl
      ? `/editor?template=${selTmpl}&type=${selType}&name=${encodeURIComponent(name)}`
      : `/editor?type=${selType}&name=${encodeURIComponent(name)}`

    try {
      const res = await projectsApi.create({
        title:        name,
        description:  desc,
        template:     selTmpl ?? undefined,
        content_type: selType,
      })
      const projectId = res.data.id
      if (selTmpl) {
        try { await templatesApi.use(selTmpl) } catch { /* non-critical */ }
      }
      onClose()
      router.push(`/editor?project=${projectId}${selTmpl ? `&template=${selTmpl}` : ''}&type=${selType}&name=${encodeURIComponent(name)}`)
    } catch {
      // Project record failed — still open editor with just the template
      onClose()
      router.push(editorUrl)
    }
  }

  function handleClose() {
    setStep(0); setSelType(null); setSelTmpl(null)
    setName(''); setDesc(''); setFiles([])
    setTemplates([])
    onClose()
  }

  const progress = ((step) / (STEPS.length - 1)) * 100

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-xl" hideClose>
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle>{t('new_project')}</DialogTitle>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {t('wiz_step_of', { n: step + 1, total: STEPS.length })} — {STEPS[step]}
              </p>
            </div>
            <button
              onClick={handleClose}
              className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)] transition-colors text-lg"
            >
              ×
            </button>
          </div>

          {/* Step indicators */}
          <div className="flex items-center gap-2 mt-4">
            {STEPS.map((s, i) => (
              <div key={s} className="flex items-center gap-2">
                <div className={cn('step-dot', i < step && 'completed', i === step && 'active')}>
                  {i < step ? <Check className="h-3 w-3" /> : i + 1}
                </div>
                {i < STEPS.length - 1 && (
                  <div className={cn(
                    'h-px flex-1 w-8 transition-colors duration-300',
                    i < step ? 'bg-[var(--success)]' : 'bg-[var(--border-subtle)]'
                  )} />
                )}
              </div>
            ))}
          </div>
          <Progress value={progress} className="mt-3 h-0.5" />
        </DialogHeader>

        {/* Step content */}
        <div className="relative overflow-hidden min-h-[260px] px-6 py-4">
          <AnimatePresence custom={dir} mode="wait">
            <motion.div
              key={step}
              custom={dir}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
            >

              {/* Step 0: Type */}
              {step === 0 && (
                <div className="grid grid-cols-3 gap-3">
                  {TYPE_OPTIONS.map((opt) => {
                    const Icon    = opt.icon
                    const active  = selType === opt.type
                    return (
                      <button
                        key={opt.type}
                        onClick={() => setSelType(opt.type)}
                        className={cn(
                          'relative flex flex-col items-center gap-3 p-5 rounded-xl border text-center transition-all duration-200',
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-dim)]'
                            : 'border-[var(--border-default)] bg-[var(--bg-3)] hover:border-[var(--border-active)] hover:bg-[var(--bg-4)]'
                        )}
                      >
                        {active && (
                          <span className="absolute top-2 right-2 h-4 w-4 rounded-full bg-[var(--accent)] flex items-center justify-center">
                            <Check className="h-2.5 w-2.5 text-[var(--primary-foreground)]" />
                          </span>
                        )}
                        <div className={cn(
                          'w-10 h-10 rounded-xl flex items-center justify-center transition-colors',
                          active ? 'bg-[var(--accent)] text-[var(--primary-foreground)]' : 'bg-[var(--bg-4)] text-[var(--text-muted)]'
                        )}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[var(--text-primary)]">{opt.label}</p>
                          <p className="text-[10px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
                            {opt.description}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}

              {/* Step 1: Template */}
              {step === 1 && (
                <div className="space-y-2 max-h-[240px] overflow-y-auto scroll-thin pr-1">
                  {tmplLoading ? (
                    <div className="flex items-center justify-center py-8 gap-2 text-[var(--text-muted)]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                    </div>
                  ) : filteredTemplates.length === 0 ? (
                    <p className="text-sm text-[var(--text-muted)] text-center py-8">
                      {t('wiz_no_tmpls')}
                    </p>
                  ) : (
                    filteredTemplates.map((tmpl) => (
                      <button
                        key={tmpl.id}
                        onClick={() => setSelTmpl(tmpl.id)}
                        className={cn(
                          'w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all duration-150',
                          selTmpl === tmpl.id
                            ? 'border-[var(--accent)] bg-[var(--accent-dim)]'
                            : 'border-[var(--border-default)] bg-[var(--bg-3)] hover:border-[var(--border-active)]'
                        )}
                      >
                        <div className="w-8 h-8 rounded-lg bg-[var(--bg-4)] flex items-center justify-center shrink-0">
                          {selTmpl === tmpl.id
                            ? <Check className="h-4 w-4 text-[var(--accent)]" />
                            : <ImageIcon className="h-4 w-4 text-[var(--text-muted)]" />
                          }
                        </div>
                        <span className="text-sm font-medium text-[var(--text-primary)]">{tmpl.title}</span>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Step 2: Details */}
              {step === 2 && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="proj-name">{t('wiz_proj_name')} *</Label>
                    <Input
                      id="proj-name"
                      placeholder={t('wiz_proj_name_ph')}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoFocus
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="proj-desc">{t('wiz_proj_desc')} <span className="text-[var(--text-muted)] normal-case">{t('wiz_proj_opt')}</span></Label>
                    <textarea
                      id="proj-desc"
                      placeholder={t('wiz_proj_desc_ph')}
                      value={desc}
                      onChange={(e) => setDesc(e.target.value)}
                      rows={3}
                      className="input-base resize-none"
                    />
                  </div>
                </div>
              )}

              {/* Step 3: Media */}
              {step === 3 && (
                <div className="space-y-3">
                  <p className="text-sm text-[var(--text-muted)]">
                    {t('wiz_media_hint')}
                  </p>
                  <UploadZone
                    accept="image/*,video/*,audio/*"
                    multiple
                    onChange={setFiles}
                    label={t('wiz_media_drop')}
                  />
                </div>
              )}

              {/* Step 4: Launch */}
              {step === 4 && (
                <div className="flex flex-col items-center gap-5 py-4 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-[var(--accent-dim)] border border-[var(--accent)]/20 flex items-center justify-center">
                    <Sparkles className="h-7 w-7 text-[var(--accent)]" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-[var(--text-primary)] mb-1">
                      {t('wiz_ready')}
                    </h3>
                    <p className="text-sm text-[var(--text-muted)] max-w-xs">
                      {t('wiz_launch_msg', { name })}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap justify-center text-sm text-[var(--text-muted)]">
                    {selType && (
                      <Badge variant={selType === 'news_image' ? 'gold' : selType === 'social_post' ? 'blue' : 'purple'}>
                        {selType.replace('_', ' ')}
                      </Badge>
                    )}
                    {files.length > 0 && (
                      <span>{t('wiz_files', { n: files.length })}</span>
                    )}
                  </div>
                </div>
              )}

            </motion.div>
          </AnimatePresence>
        </div>

        <DialogFooter>
          {step > 0 && (
            <Button variant="ghost" onClick={() => go(-1)} disabled={loading}>
              <ArrowLeft className="h-4 w-4" />
              {t('wiz_back')}
            </Button>
          )}
          <div className="flex-1" />
          {step < STEPS.length - 1 ? (
            <Button variant="accent" onClick={() => go(1)} disabled={!canAdvance()}>
              {t('wiz_continue')}
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="accent" onClick={handleLaunch} loading={loading}>
              <Sparkles className="h-4 w-4" />
              {t('wiz_open_editor')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
