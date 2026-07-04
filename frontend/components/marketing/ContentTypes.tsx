'use client'

import { motion } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { Newspaper, Share2, Clapperboard, Languages, AudioLines, FileAudio, ArrowRight } from 'lucide-react'
import { useTranslation, type DictKey } from '@/lib/i18n'
import { Button } from '@/components/ui/button'

const ease = [0.22, 1, 0.36, 1] as const

type Item = { icon: React.ComponentType<{ className?: string }>; t: DictKey; d: DictKey; cat: DictKey }
const ITEMS: Item[] = [
  { icon: Newspaper,    t: 'lp_use_1_t', d: 'lp_use_1_d', cat: 'lp_tpl_c1' },
  { icon: Share2,       t: 'lp_use_2_t', d: 'lp_use_2_d', cat: 'lp_tpl_c4' },
  { icon: Clapperboard, t: 'lp_use_3_t', d: 'lp_use_3_d', cat: 'lp_tpl_c6' },
  { icon: Languages,    t: 'lp_use_4_t', d: 'lp_use_4_d', cat: 'lp_use_4_t' },
  { icon: AudioLines,   t: 'lp_use_5_t', d: 'lp_use_5_d', cat: 'lp_use_5_t' },
  { icon: FileAudio,    t: 'lp_use_6_t', d: 'lp_use_6_d', cat: 'lp_tpl_c7' },
]

export function ContentTypes() {
  const { t } = useTranslation()
  const router = useRouter()

  return (
    <section id="use-cases" className="section scroll-mt-24" style={{ background: 'var(--bg-1)' }}>
      <div className="landing-shell">
        <div className="max-w-2xl mx-auto text-center mb-12 md:mb-16">
          <span className="eyebrow">{t('lp_use_eyebrow')}</span>
          <h2 className="display-2 mt-5" style={{ color: 'var(--text-primary)' }}>{t('lp_use_title')}</h2>
          <p className="lead mt-4">{t('lp_use_sub')}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ITEMS.map(({ icon: Icon, t: title, d, cat }, i) => (
            <motion.article
              key={title}
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: (i % 3) * 0.06, ease }}
              className="group flex flex-col p-5 transition-all duration-200 hover:-translate-y-1"
              style={{ borderRadius: 18, border: '1px solid var(--border-subtle)', background: 'var(--bg-2)', boxShadow: 'var(--shadow-soft)' }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(var(--accent-rgb),0.4)' }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-subtle)' }}
            >
              <div className="flex items-start gap-3.5">
                <span className="grid place-items-center rounded-xl shrink-0" style={{ width: 44, height: 44, background: 'var(--accent-dim)', color: 'var(--accent)' }}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold truncate" style={{ color: 'var(--text-primary)' }}>{t(title)}</h3>
                  <p className="text-[13px] mt-0.5 leading-snug" style={{ color: 'var(--text-secondary)' }}>{t(d)}</p>
                </div>
              </div>

              <div className="mt-4 pt-3.5 flex items-center justify-between gap-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
                <span className="inline-flex items-center rounded-md px-2 py-1 text-[11px] font-semibold" style={{ background: 'var(--bg-3)', color: 'var(--text-secondary)' }}>
                  {t(cat)}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--accent)' }} aria-hidden="true" />
                  {t('lp_use_ready')}
                </span>
              </div>
            </motion.article>
          ))}
        </div>

        <div className="mt-10 flex justify-center">
          <Button variant="outline" size="lg" shape="pill" onClick={() => router.push('/login')}>
            {t('lp_use_see_all')}
            <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  )
}
