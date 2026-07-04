'use client'

import { motion } from 'framer-motion'
import { Star, Quote } from 'lucide-react'
import { useTranslation, DictKey } from '@/lib/i18n'
import { SpotlightCard } from './SpotlightCard'

const ease = [0.22, 1, 0.36, 1] as const

const ITEMS: Array<{ q: DictKey; n: DictKey; r: DictKey }> = [
  { q: 'lp_tst_1_q', n: 'lp_tst_1_n', r: 'lp_tst_1_r' },
  { q: 'lp_tst_2_q', n: 'lp_tst_2_n', r: 'lp_tst_2_r' },
  { q: 'lp_tst_3_q', n: 'lp_tst_3_n', r: 'lp_tst_3_r' },
]

function initials(name: string) {
  return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()
}

export function Testimonials() {
  const { t } = useTranslation()

  return (
    <section id="testimonials" className="section scroll-mt-24" style={{ background: 'var(--bg-1)' }}>
      <div className="landing-shell">
        <div className="max-w-2xl mx-auto text-center mb-12 md:mb-16">
          <span className="eyebrow">{t('lp_tst_eyebrow')}</span>
          <h2 className="display-2 mt-5" style={{ color: 'var(--text-primary)' }}>{t('lp_tst_title')}</h2>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {ITEMS.map((item, i) => {
            const name = t(item.n)
            return (
              <motion.div
                key={item.q}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.5, delay: i * 0.1, ease }}
              >
                <SpotlightCard className="feature-card p-7 h-full">
                  <Quote className="h-7 w-7 mb-4 rtl:-scale-x-100" style={{ color: 'var(--accent)', opacity: 0.5 }} aria-hidden="true" />
                  <div className="flex gap-0.5 mb-4" aria-hidden="true">
                    {Array.from({ length: 5 }).map((_, s) => (
                      <Star key={s} className="h-4 w-4" style={{ color: 'var(--warning)', fill: 'var(--warning)' }} />
                    ))}
                  </div>
                  <blockquote className="text-sm leading-relaxed flex-1" style={{ color: 'var(--text-primary)' }}>
                    “{t(item.q)}”
                  </blockquote>
                  <figcaption className="flex items-center gap-3 mt-6 pt-5" style={{ borderTop: '1px solid var(--border-subtle)' }}>
                    <span className="grid place-items-center rounded-full text-sm font-bold shrink-0" style={{ width: 42, height: 42, background: 'var(--accent-dim)', color: 'var(--accent)' }} aria-hidden="true">
                      {initials(name)}
                    </span>
                    <span>
                      <span className="block text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{name}</span>
                      <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>{t(item.r)}</span>
                    </span>
                  </figcaption>
                </SpotlightCard>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
