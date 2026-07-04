'use client'

import { motion } from 'framer-motion'
import { useTranslation, DictKey } from '@/lib/i18n'

const ease = [0.22, 1, 0.36, 1] as const

const ROWS: Array<{ label: DictKey; old: DictKey; neu: DictKey }> = [
  { label: 'lp_cmp_r1_label', old: 'lp_cmp_r1_old', neu: 'lp_cmp_r1_new' },
  { label: 'lp_cmp_r2_label', old: 'lp_cmp_r2_old', neu: 'lp_cmp_r2_new' },
  { label: 'lp_cmp_r3_label', old: 'lp_cmp_r3_old', neu: 'lp_cmp_r3_new' },
  { label: 'lp_cmp_r4_label', old: 'lp_cmp_r4_old', neu: 'lp_cmp_r4_new' },
  { label: 'lp_cmp_r5_label', old: 'lp_cmp_r5_old', neu: 'lp_cmp_r5_new' },
]

const COLS = 'grid grid-cols-[1.4fr_1fr_1fr]'

export function Comparison() {
  const { t } = useTranslation()

  return (
    <section id="why" className="section scroll-mt-24" style={{ background: 'var(--bg-1)' }}>
      <div className="landing-shell">
        <div className="max-w-2xl mx-auto text-center mb-12 md:mb-16">
          <span className="eyebrow">{t('lp_cmp_eyebrow')}</span>
          <h2 className="display-2 mt-5" style={{ color: 'var(--text-primary)' }}>{t('lp_cmp_title')}</h2>
          <p className="lead mt-4">{t('lp_cmp_sub')}</p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.55, ease }}
          className="max-w-3xl mx-auto rounded-3xl overflow-hidden"
          style={{ background: 'var(--bg-2)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-soft)' }}
        >
          {/* header */}
          <div className={COLS}>
            <div className="px-4 sm:px-6 py-5" />
            <div className="px-3 sm:px-6 py-5 text-center text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>
              {t('lp_cmp_old_head')}
            </div>
            <div
              className="px-3 sm:px-6 py-5 text-center text-sm font-extrabold"
              style={{ color: 'var(--accent)', background: 'var(--accent-dim)' }}
            >
              {t('lp_cmp_new_head')}
            </div>
          </div>

          {/* rows */}
          {ROWS.map((row, i) => (
            <div key={row.label} className={`${COLS} items-stretch`} style={{ borderTop: '1px solid var(--border-subtle)' }}>
              <div className="px-4 sm:px-6 py-4 flex items-center text-[13px] sm:text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                {t(row.label)}
              </div>
              <div className="px-3 sm:px-6 py-4 flex items-center justify-center text-center text-[12px] sm:text-sm" style={{ color: 'var(--text-muted)' }}>
                {t(row.old)}
              </div>
              <div
                className="px-3 sm:px-6 py-4 flex items-center justify-center text-center text-[12px] sm:text-sm font-semibold"
                style={{ background: 'var(--accent-dim)', color: 'var(--text-primary)' }}
              >
                {t(row.neu)}
              </div>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  )
}
