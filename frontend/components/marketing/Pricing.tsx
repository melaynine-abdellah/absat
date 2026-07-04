'use client'

import { motion } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslation, DictKey } from '@/lib/i18n'

const ease = [0.22, 1, 0.36, 1] as const

type Tier = {
  name: DictKey
  price: DictKey
  desc: DictKey
  features: DictKey[]
  period?: boolean
  popular?: boolean
  cta: DictKey
  ctaVariant: 'accent' | 'outline'
  action: 'login' | 'contact'
}

const TIERS: Tier[] = [
  {
    name: 'lp_prc_t1_name', price: 'lp_prc_t1_price', desc: 'lp_prc_t1_desc',
    features: ['lp_prc_t1_f1', 'lp_prc_t1_f2', 'lp_prc_t1_f3'],
    cta: 'lp_prc_cta', ctaVariant: 'outline', action: 'login',
  },
  {
    name: 'lp_prc_t2_name', price: 'lp_prc_t2_price', desc: 'lp_prc_t2_desc',
    features: ['lp_prc_t2_f1', 'lp_prc_t2_f2', 'lp_prc_t2_f3', 'lp_prc_t2_f4'],
    period: true, popular: true,
    cta: 'lp_prc_cta', ctaVariant: 'accent', action: 'login',
  },
  {
    name: 'lp_prc_t3_name', price: 'lp_prc_t3_price', desc: 'lp_prc_t3_desc',
    features: ['lp_prc_t3_f1', 'lp_prc_t3_f2', 'lp_prc_t3_f3', 'lp_prc_t3_f4'],
    cta: 'lp_prc_cta_pro', ctaVariant: 'outline', action: 'contact',
  },
]

export function Pricing() {
  const { t } = useTranslation()
  const router = useRouter()

  return (
    <section id="pricing" className="section scroll-mt-24">
      <div className="landing-shell">
        <div className="max-w-2xl mx-auto text-center mb-12 md:mb-16">
          <span className="eyebrow">{t('lp_prc_eyebrow')}</span>
          <h2 className="display-2 mt-5" style={{ color: 'var(--text-primary)' }}>{t('lp_prc_title')}</h2>
          <p className="lead mt-4">{t('lp_prc_sub')}</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto items-stretch">
          {TIERS.map((tier, i) => {
            const popular = !!tier.popular
            return (
              <motion.div
                key={tier.name}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.5, delay: i * 0.08, ease }}
                className="relative flex flex-col rounded-3xl p-7"
                style={{
                  background: 'var(--bg-2)',
                  border: `1px solid ${popular ? 'rgba(var(--accent-rgb),0.55)' : 'var(--border-subtle)'}`,
                  boxShadow: popular ? 'var(--shadow-lg), 0 0 0 1px rgba(var(--accent-rgb),0.25)' : 'var(--shadow-soft)',
                }}
              >
                {popular && (
                  <span
                    className="absolute -top-3 left-1/2 -translate-x-1/2 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full"
                    style={{ background: 'var(--accent)', color: '#fff', boxShadow: 'var(--shadow-accent)' }}
                  >
                    {t('lp_prc_popular')}
                  </span>
                )}

                <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{t(tier.name)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>{t(tier.desc)}</p>

                <div className="mt-5 flex items-end gap-1.5">
                  <span className="text-4xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>{t(tier.price)}</span>
                  {tier.period && <span className="mb-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>{t('lp_prc_mo')}</span>}
                </div>

                <ul className="mt-6 space-y-3 flex-1" role="list">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-center gap-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
                      <span className="grid place-items-center rounded-full shrink-0" style={{ width: 20, height: 20, background: 'var(--accent-dim)', color: 'var(--accent)' }}>
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                      {t(f)}
                    </li>
                  ))}
                </ul>

                <Button
                  variant={tier.ctaVariant}
                  size="lg"
                  shape="pill"
                  className="mt-7 w-full"
                  onClick={() => router.push(tier.action === 'login' ? '/login' : '/login')}
                >
                  {t(tier.cta)}
                </Button>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
