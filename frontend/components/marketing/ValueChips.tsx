'use client'

import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { useTranslation, type DictKey } from '@/lib/i18n'

const ease = [0.22, 1, 0.36, 1] as const

const CHIPS: DictKey[] = ['lp_chip_1', 'lp_chip_2', 'lp_chip_3', 'lp_chip_4', 'lp_chip_5']

/** cvite-style strip of value chips, sitting just under the hero. */
export function ValueChips() {
  const { t } = useTranslation()

  return (
    <section className="section-sm" style={{ paddingBlock: 'clamp(20px, 3vw, 36px)' }}>
      <div className="landing-shell">
        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          {CHIPS.map((c, i) => (
            <motion.span
              key={c}
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.4, delay: i * 0.05, ease }}
              className="inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-medium"
              style={{ background: 'var(--bg-2)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              <span className="grid place-items-center rounded-full shrink-0" style={{ width: 18, height: 18, background: 'var(--accent-dim)', color: 'var(--accent)' }}>
                <Check className="h-3 w-3" aria-hidden="true" />
              </span>
              {t(c)}
            </motion.span>
          ))}
        </div>
      </div>
    </section>
  )
}
