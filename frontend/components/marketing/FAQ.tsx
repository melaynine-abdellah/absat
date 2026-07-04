'use client'

import { useState, useId } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { useTranslation, DictKey } from '@/lib/i18n'

const ITEMS: Array<{ q: DictKey; a: DictKey }> = [
  { q: 'lp_faq_q1', a: 'lp_faq_a1' },
  { q: 'lp_faq_q2', a: 'lp_faq_a2' },
  { q: 'lp_faq_q3', a: 'lp_faq_a3' },
  { q: 'lp_faq_q4', a: 'lp_faq_a4' },
  { q: 'lp_faq_q5', a: 'lp_faq_a5' },
]

export function FAQ() {
  const { t } = useTranslation()
  const [open, setOpen] = useState<number | null>(0)
  const baseId = useId()

  return (
    <section id="faq" className="section scroll-mt-24">
      <div className="landing-shell max-w-3xl">
        <div className="text-center mb-12 md:mb-14">
          <span className="eyebrow">{t('lp_faq_eyebrow')}</span>
          <h2 className="display-2 mt-5" style={{ color: 'var(--text-primary)' }}>{t('lp_faq_title')}</h2>
        </div>

        <ul className="flex flex-col gap-3" role="list">
          {ITEMS.map((item, i) => {
            const isOpen = open === i
            const panelId = `${baseId}-panel-${i}`
            const btnId = `${baseId}-btn-${i}`
            return (
              <li key={item.q} className="surface overflow-hidden" style={{ borderRadius: 18 }}>
                <button
                  id={btnId}
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="w-full flex items-center justify-between gap-4 text-start px-5 sm:px-6 py-5 min-h-[60px] transition-colors"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span className="text-[15px] sm:text-base font-semibold">{t(item.q)}</span>
                  <ChevronDown
                    className="h-5 w-5 shrink-0 transition-transform duration-300"
                    style={{ color: 'var(--accent)', transform: isOpen ? 'rotate(180deg)' : 'none' }}
                    aria-hidden="true"
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      role="region"
                      aria-labelledby={btnId}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      style={{ overflow: 'hidden' }}
                    >
                      <p className="px-5 sm:px-6 pb-5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {t(item.a)}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
