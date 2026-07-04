'use client'

import { CheckCircle2, Loader2, CloudOff } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from '@/lib/i18n'

interface AutosaveStatusProps {
  saving: boolean
  saved:  boolean
  error?: boolean
}

export function AutosaveStatus({ saving, saved, error }: AutosaveStatusProps) {
  const { t } = useTranslation()
  return (
    <AnimatePresence mode="wait">
      {saving && (
        <motion.div
          key="saving"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 4 }}
          className="flex items-center gap-1.5 text-[var(--text-muted)] text-xs"
        >
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>{t('ed_saving')}</span>
        </motion.div>
      )}
      {!saving && saved && !error && (
        <motion.div
          key="saved"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 4 }}
          className="flex items-center gap-1.5 text-[var(--success)] text-xs"
        >
          <CheckCircle2 className="h-3 w-3" />
          <span>{t('ed_saved')}</span>
        </motion.div>
      )}
      {!saving && error && (
        <motion.div
          key="error"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 4 }}
          className="flex items-center gap-1.5 text-[var(--danger)] text-xs"
        >
          <CloudOff className="h-3 w-3" />
          <span>{t('ed_save_failed')}</span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
