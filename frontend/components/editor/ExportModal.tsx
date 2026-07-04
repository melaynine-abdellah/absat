'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Download, Image, FileImage, Settings2, Check } from 'lucide-react'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

type Format  = 'png' | 'jpg' | 'webp' | 'pdf'
type Quality = 'web' | 'print' | 'social'

interface ExportOption<T extends string> {
  value:       T
  label:       string
  description: string
}

interface ExportModalProps {
  open:     boolean
  onClose:  () => void
  onExport: (format: Format, quality: Quality) => Promise<void>
}

export function ExportModal({ open, onClose, onExport }: ExportModalProps) {
  const { t } = useTranslation()
  const [format,    setFormat]    = useState<Format>('png')
  const [quality,   setQuality]   = useState<Quality>('social')
  const [exporting, setExporting] = useState(false)
  const [done,      setDone]      = useState(false)

  const FORMATS: ExportOption<Format>[] = [
    { value: 'png',  label: 'PNG',  description: t('ed_fmt_png') },
    { value: 'jpg',  label: 'JPG',  description: t('ed_fmt_jpg') },
    { value: 'webp', label: 'WebP', description: t('ed_fmt_webp') },
    { value: 'pdf',  label: 'PDF',  description: t('ed_fmt_pdf') },
  ]

  const QUALITIES: ExportOption<Quality>[] = [
    { value: 'web',    label: t('ed_res_web'),    description: t('ed_res_web_d') },
    { value: 'social', label: t('ed_res_social'), description: t('ed_res_social_d') },
    { value: 'print',  label: t('ed_res_print'),  description: t('ed_res_print_d') },
  ]

  async function handleExport() {
    setExporting(true)
    try {
      await onExport(format, quality)
      setDone(true)
      setTimeout(() => { setDone(false); onClose() }, 1500)
    } catch {
      setExporting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="h-4 w-4 text-[var(--accent)]" />
            {t('ed_export_design')}
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 py-4 space-y-6">
          {/* Format */}
          <div className="space-y-3">
            <Label>{t('ed_format')}</Label>
            <div className="grid grid-cols-4 gap-2">
              {FORMATS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setFormat(f.value)}
                  className={cn(
                    'p-3 rounded-xl border text-center transition-all duration-150 space-y-1',
                    format === f.value
                      ? 'border-[var(--accent)] bg-[var(--accent-dim)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-3)] hover:border-[var(--border-active)]'
                  )}
                >
                  <p className={cn('text-sm font-bold', format === f.value ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]')}>
                    {f.label}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] leading-tight">{f.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Quality */}
          <div className="space-y-3">
            <Label>{t('ed_resolution')}</Label>
            <div className="space-y-2">
              {QUALITIES.map((q) => (
                <button
                  key={q.value}
                  onClick={() => setQuality(q.value)}
                  className={cn(
                    'w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all duration-150',
                    quality === q.value
                      ? 'border-[var(--accent)] bg-[var(--accent-dim)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-3)] hover:border-[var(--border-active)]'
                  )}
                >
                  <div className={cn(
                    'w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors',
                    quality === q.value ? 'border-[var(--accent)] bg-[var(--accent)]' : 'border-[var(--border-active)]'
                  )}>
                    {quality === q.value && <Check className="h-2.5 w-2.5 text-[var(--primary-foreground)]" />}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{q.label}</p>
                    <p className="text-xs text-[var(--text-muted)]">{q.description}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={exporting}>
            {t('cancel')}
          </Button>
          <Button
            variant="accent"
            onClick={handleExport}
            loading={exporting}
            disabled={done}
          >
            {done ? (
              <><Check className="h-4 w-4" /> {t('ed_exported')}</>
            ) : (
              <><Download className="h-4 w-4" /> {t('export')} {format.toUpperCase()}</>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
