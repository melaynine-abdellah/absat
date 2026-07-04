'use client'

import { motion } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslation } from '@/lib/i18n'
import { BrandOrb } from './BrandOrb'

const ease = [0.22, 1, 0.36, 1] as const

export function CTABand() {
  const { t } = useTranslation()
  const router = useRouter()

  return (
    <section className="section-sm">
      <div className="landing-shell">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6, ease }}
          className="cta-band px-6 py-16 sm:py-24 text-center"
        >
          {/* Glowing brand orb centerpiece (WebGL, client-only) */}
          <div className="absolute inset-0 grid place-items-center pointer-events-none" aria-hidden="true">
            <BrandOrb className="w-[440px] h-[440px] max-w-[85%] opacity-55" />
          </div>

          <div className="relative z-10">
            <h2 className="display-2 mb-4" style={{ color: '#fff' }}>{t('lp_cta_title')}</h2>
            <p className="text-base sm:text-lg max-w-xl mx-auto mb-9" style={{ color: 'rgba(255,255,255,0.86)' }}>
              {t('lp_cta_sub')}
            </p>
            <Button
              size="xl"
              shape="pill"
              onClick={() => router.push('/login')}
              className="bg-white text-[var(--accent)] hover:bg-white/90 shadow-[0_8px_30px_rgba(0,0,0,0.18)]"
            >
              {t('lp_cta_btn')}
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
