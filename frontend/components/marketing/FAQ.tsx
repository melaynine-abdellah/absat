'use client'

import { useState, useId } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, ArrowRight } from 'lucide-react'
import { useTranslation, type DictKey } from '@/lib/i18n'
import { SplitWords } from './motion/SplitWords'

const ITEMS: Array<{ q: DictKey; a: DictKey }> = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
  q: `lp_faq_q${n}` as DictKey,
  a: `lp_faq_a${n}` as DictKey,
}))

/**
 * Questions, answered: the title and a way to write to us on one side, a numbered list of
 * questions on the other. One answer open at a time; the plus turns into a cross.
 */
export function FAQ() {
  const { t } = useTranslation()
  const [open, setOpen] = useState<number | null>(null)
  const baseId = useId()

  return (
    <section id="faq" className="section scroll-mt-24">
      <div className="landing-shell grid gap-12 md:grid-cols-[1fr_1.15fr] md:gap-16">
        <div className="md:sticky md:top-28 md:self-start">
          <SplitWords className="display-2 max-w-sm" style={{ color: 'var(--text-primary)' }} parts={[t('lp_faq_side_title')]} />
          <p className="mt-5 max-w-xs text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t('lp_faq_side_sub')}</p>
          <a
            href="#contact"
            className="mt-7 inline-flex h-11 items-center gap-2 px-5 text-[14px] font-semibold no-underline"
            style={{ background: 'var(--accent-solid)', color: 'var(--on-accent)' }}
          >
            {t('lp_faq_side_btn')}
            <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          </a>
        </div>

        <ul className="flex flex-col gap-2" role="list">
          {ITEMS.map((item, i) => {
            const isOpen = open === i
            const panelId = `${baseId}-panel-${i}`
            const btnId = `${baseId}-btn-${i}`
            return (
              <li key={item.q} style={{ background: 'var(--bg-2)', border: '1px solid var(--panel-border)' }}>
                <button
                  id={btnId}
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="group flex min-h-[58px] w-full items-center gap-5 px-5 py-4 text-start"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span className="noir-mono w-6 shrink-0 text-[12px]" style={{ color: isOpen ? 'var(--accent)' : 'var(--text-muted)' }}>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="flex-1 text-[15px]">{t(item.q)}</span>
                  <Plus
                    className="h-5 w-5 shrink-0 transition-transform duration-300 group-hover:text-[var(--accent)]"
                    style={{ transform: isOpen ? 'rotate(45deg)' : 'none', color: isOpen ? 'var(--accent)' : undefined }}
                    strokeWidth={1.5}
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
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      style={{ overflow: 'hidden' }}
                    >
                      <p className="pb-5 pe-12 ps-[64px] text-[14px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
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
