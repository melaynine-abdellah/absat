'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { UploadZone } from '@/components/shared/UploadZone'
import { Check, ImageIcon, Share2, Video, ArrowRight, ArrowLeft, Edit3, Upload, Settings2, Send } from 'lucide-react'
import { cn } from '@/lib/utils'
import { templatesApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'

interface TemplateCreateWizardProps {
  open:    boolean
  onClose: () => void
}

type TemplateType = 'news_image' | 'social_post' | 'video'

const slideVariants = {
  enter: (dir: number) => ({ x: dir > 0 ? 40 : -40, opacity: 0 }),
  center: { x: 0, opacity: 1, transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] } },
  exit:  (dir: number) => ({ x: dir > 0 ? -40 : 40, opacity: 0, transition: { duration: 0.2 } }),
}

export function TemplateCreateWizard({ open, onClose }: TemplateCreateWizardProps) {
  const router  = useRouter()
  const { t }   = useTranslation()

  const STEPS = [t('wiz_s_type'), t('wiz_s_details'), t('tcw_s_thumb'), t('tcw_s_publish')]

  const TYPE_OPTIONS: Array<{ type: TemplateType; label: string; desc: string; icon: React.ReactNode; color: string }> = [
    { type: 'news_image',  label: t('wiz_t_news'),   desc: t('tcw_news_d'),   icon: <ImageIcon className="h-6 w-6" />, color: 'from-[rgba(var(--accent-rgb),0.20)] to-[rgba(var(--accent-rgb),0.05)] border-[rgba(var(--accent-rgb),0.30)]' },
    { type: 'social_post', label: t('wiz_t_social'),  desc: t('tcw_social_d'), icon: <Share2 className="h-6 w-6" />,    color: 'from-blue-500/20 to-blue-500/5 border-blue-500/30' },
    { type: 'video',       label: t('nav_video'),     desc: t('tcw_video_d'),  icon: <Video className="h-6 w-6" />,     color: 'from-purple-500/20 to-purple-500/5 border-purple-500/30' },
  ]

  const [step,      setStep]      = useState(0)
  const [dir,       setDir]       = useState(1)
  const [type,      setType]      = useState<TemplateType>('news_image')
  const [name,      setName]      = useState('')
  const [desc,      setDesc]      = useState('')
  const [thumbnail, setThumbnail] = useState<File | null>(null)
  const [tags,      setTags]      = useState('')
  const [submitting,setSubmitting]= useState(false)

  function go(next: number) {
    setDir(next > step ? 1 : -1)
    setStep(next)
  }

  function handleClose() {
    setStep(0); setDir(1); setName(''); setDesc(''); setThumbnail(null); setTags('')
    onClose()
  }

  async function handlePublish() {
    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('title', name)
      formData.append('description', desc)
      formData.append('template_type', type)
      formData.append('status', 'draft')
      if (tags.trim()) formData.append('tags', tags.trim())
      if (thumbnail) formData.append('thumbnail', thumbnail)
      const res = await templatesApi.create(formData)
      const id = res.data?.id
      handleClose()
      if (type === 'video') {
        router.push(`/video-editor?template=${id}`)
      } else {
        router.push(`/editor?template=${id}&type=${type}&name=${encodeURIComponent(name)}`)
      }
    } catch {
      handleClose()
      if (type === 'video') {
        router.push(`/video-editor`)
      } else {
        router.push(`/editor?type=${type}&name=${encodeURIComponent(name)}`)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const canNext = [
    true,                       // Step 0: type always selected
    name.trim().length >= 2,    // Step 1: name required
    true,                       // Step 2: thumbnail optional
    true,                       // Step 3: ready to publish
  ]

  const progress = ((step + 1) / STEPS.length) * 100

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-lg bg-[var(--bg-2)] border-[var(--border-default)] p-0 gap-0 overflow-hidden rounded-2xl">
        <DialogHeader className="px-6 pt-6 pb-0">
          <DialogTitle className="text-base font-bold text-[var(--text-primary)]">
            {t('tcw_title')}
          </DialogTitle>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {t('wiz_step_of', { n: step + 1, total: STEPS.length })} — {STEPS[step]}
          </p>
        </DialogHeader>

        {/* Progress */}
        <div className="px-6 pt-3">
          <Progress value={progress} className="h-1" />
          <div className="flex justify-between mt-1.5">
            {STEPS.map((s, i) => (
              <span key={s} className={cn('text-[10px] font-medium transition-colors', i === step ? 'text-[var(--accent)]' : i < step ? 'text-[var(--success)]' : 'text-[var(--text-muted)]')}>
                {i < step && <Check className="h-2.5 w-2.5 inline mr-0.5" />}{s}
              </span>
            ))}
          </div>
        </div>

        {/* Step content */}
        <div className="px-6 py-5 min-h-[320px] overflow-hidden">
          <AnimatePresence custom={dir} mode="wait">
            {/* Step 0: Type */}
            {step === 0 && (
              <motion.div key="type" custom={dir} variants={slideVariants} initial="enter" animate="center" exit="exit">
                <p className="text-xs text-[var(--text-muted)] mb-4">{t('tcw_type_hint')}</p>
                <div className="space-y-3">
                  {TYPE_OPTIONS.map((opt) => (
                    <button
                      key={opt.type}
                      onClick={() => setType(opt.type)}
                      className={cn(
                        'w-full flex items-center gap-4 p-4 rounded-xl border bg-gradient-to-r transition-all text-left',
                        type === opt.type
                          ? `${opt.color} shadow-sm`
                          : 'border-[var(--border-subtle)] bg-[var(--bg-3)] hover:bg-[var(--bg-4)] hover:border-[var(--border-default)]'
                      )}
                    >
                      <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center shrink-0',
                        type === opt.type ? 'bg-[rgba(var(--fg-rgb),0.10)]' : 'bg-[var(--bg-4)]'
                      )}>
                        <span className={type === opt.type ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}>{opt.icon}</span>
                      </div>
                      <div>
                        <p className={cn('text-sm font-semibold', type === opt.type ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]')}>{opt.label}</p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{opt.desc}</p>
                      </div>
                      {type === opt.type && <Check className="h-4 w-4 text-[var(--accent)] ml-auto shrink-0" />}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Step 1: Details */}
            {step === 1 && (
              <motion.div key="details" custom={dir} variants={slideVariants} initial="enter" animate="center" exit="exit" className="space-y-4">
                <p className="text-xs text-[var(--text-muted)] mb-2">{t('tcw_details_hint')}</p>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">{t('tcw_name_lbl')}</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input-base w-full"
                    placeholder="e.g. Tesri7 — Breaking News v3"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">{t('tcw_desc_lbl')}</label>
                  <textarea
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    className="input-base w-full resize-none"
                    rows={3}
                    placeholder="Describe the use case, content type, or format…"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">{t('tcw_tags_lbl')}</label>
                  <input
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    className="input-base w-full"
                    placeholder="breaking, arabic, 16:9"
                  />
                </div>
              </motion.div>
            )}

            {/* Step 2: Thumbnail */}
            {step === 2 && (
              <motion.div key="thumbnail" custom={dir} variants={slideVariants} initial="enter" animate="center" exit="exit">
                <p className="text-xs text-[var(--text-muted)] mb-4">{t('tcw_thumb_hint')}</p>
                {thumbnail ? (
                  <div className="relative rounded-xl overflow-hidden border border-[var(--border-default)] aspect-video bg-[var(--bg-3)]">
                    <img src={URL.createObjectURL(thumbnail)} alt="Thumbnail" className="w-full h-full object-cover" />
                    <button
                      onClick={() => setThumbnail(null)}
                      className="absolute top-2 right-2 bg-[var(--overlay-bg)] text-[var(--text-primary)] rounded-full p-1 hover:bg-[rgba(var(--fg-rgb),0.2)] transition-colors"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <UploadZone
                    accept="image/*"
                    multiple={false}
                    onChange={(files) => setThumbnail(files[0] ?? null)}
                    label={t('tcw_thumb_drop')}
                  />
                )}
                <p className="text-[11px] text-[var(--text-muted)] mt-3 text-center">
                  {t('tcw_thumb_editor')}
                </p>
              </motion.div>
            )}

            {/* Step 3: Publish */}
            {step === 3 && (
              <motion.div key="publish" custom={dir} variants={slideVariants} initial="enter" animate="center" exit="exit">
                <div className="bg-[var(--bg-3)] border border-[var(--border-subtle)] rounded-xl p-4 space-y-3 mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[var(--accent-dim)] border border-[var(--accent)]/20 flex items-center justify-center">
                      {TYPE_OPTIONS.find(o => o.type === type)?.icon}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">{name}</p>
                      <p className="text-[11px] text-[var(--text-muted)] capitalize">{type.replace('_', ' ')}</p>
                    </div>
                  </div>
                  {desc && <p className="text-xs text-[var(--text-secondary)]">{desc}</p>}
                  {tags && (
                    <div className="flex flex-wrap gap-1.5">
                      {tags.split(',').map((t) => t.trim()).filter(Boolean).map((t) => (
                        <span key={t} className="px-2 py-0.5 rounded-md bg-[var(--bg-4)] text-[10px] text-[var(--text-muted)] border border-[var(--border-subtle)]">{t}</span>
                      ))}
                    </div>
                  )}
                  {thumbnail && (
                    <div className="flex items-center gap-2 text-[11px] text-[var(--success)]">
                      <Check className="h-3 w-3" /> {t('tcw_thumb_ready')}
                    </div>
                  )}
                </div>
                <div className="bg-[var(--accent-dim)] border border-[var(--accent)]/20 rounded-xl p-3">
                  <p className="text-xs text-[var(--accent)] font-medium">{t('tcw_what_next')}</p>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                    {t('tcw_next_desc')}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 pb-6">
          <Button variant="ghost" size="sm" onClick={step > 0 ? () => go(step - 1) : handleClose}>
            <ArrowLeft className="h-3.5 w-3.5" />
            {step > 0 ? t('wiz_back') : t('cancel')}
          </Button>
          <div className="flex gap-2">
            {step < STEPS.length - 1 ? (
              <Button variant="accent" size="sm" onClick={() => go(step + 1)} disabled={!canNext[step]}>
                {t('tcw_next_btn')}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button variant="accent" size="sm" onClick={handlePublish} loading={submitting}>
                <Send className="h-3.5 w-3.5" />
                {t('tcw_publish_btn')}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
