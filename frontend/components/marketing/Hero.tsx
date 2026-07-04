'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { ArrowRight, Sparkles, Play, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslation, type Lang } from '@/lib/i18n'
import RotatingText from '@/components/RotatingText'

const ease = [0.22, 1, 0.36, 1] as const

/** Headline accent words cycled by reactbits RotatingText. */
const ROTATING: Record<Lang, string[]> = {
  fr: ['vite', 'loin', 'fort', 'libre'],
  ar: ['بسرعة', 'بذكاء', 'بسهولة', 'بكفاءة'],
}

/**
 * cvite-style product shot — a real app screenshot, framed with a faint neon
 * edge (a brighter segment travels around it via `.neon-frame`), fading out at
 * the bottom into the page background.
 */
function ProductShot() {
  return (
    <div
      className="neon-frame relative w-full overflow-hidden"
      style={{
        borderRadius: 16,
        WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 60%, transparent 97%)',
        maskImage: 'linear-gradient(to bottom, #000 0%, #000 60%, transparent 97%)',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/screenshots/step-1.png"
        alt=""
        draggable={false}
        className="block w-full h-auto select-none"
      />
    </div>
  )
}

export function Hero() {
  const { t, lang } = useTranslation()
  const router = useRouter()
  const reduceMotion = useReducedMotion()

  return (
    <section className="relative overflow-hidden">
      {/* soft mesh + glow backdrop */}
      <div className="hero-mesh" aria-hidden="true" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-0"
        style={{ height: 620, background: 'radial-gradient(60% 50% at 50% 0%, rgba(var(--accent-rgb),0.16), transparent 72%)' }}
      />

      <div
        className="landing-shell relative z-10"
        style={{ paddingTop: 'clamp(40px, 6vw, 92px)', paddingBottom: 'clamp(40px, 6vw, 80px)' }}
      >
        {/* ── Centered copy ── */}
        <div className="mx-auto max-w-3xl text-center">
          <motion.span
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}
            className="eyebrow"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> {t('lp_hero_badge')}
          </motion.span>

          <motion.h1
            initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.08, ease }}
            className="display mt-6"
            style={{ color: 'var(--text-primary)', lineHeight: 1.1 }}
          >
            {t('lp_hero_title1')}{' '}
            {lang === 'fr' ? 'plus ' : ''}
            <span
              className="inline-flex overflow-hidden align-bottom"
              style={{ minWidth: lang === 'ar' ? '6ch' : '4.5ch', lineHeight: 1.1 }}
            >
              <RotatingText
                key={lang}
                texts={ROTATING[lang]}
                auto={!reduceMotion}
                splitBy="words"
                staggerDuration={0}
                rotationInterval={2400}
                mainClassName="py-[0.05em]"
                elementLevelClassName="text-gradient"
                transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              />
            </span>{' '}
            {t('lp_hero_title2')}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.16, ease }}
            className="lead mt-6 mx-auto max-w-xl"
          >
            {t('lp_hero_sub')}
          </motion.p>
        </div>

        {/* ── Offer / highlight card ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.22, ease }}
          className="relative mx-auto mt-9 w-full max-w-2xl overflow-hidden"
          style={{
            borderRadius: 20,
            border: '1px solid rgba(var(--accent-rgb),0.28)',
            background: 'var(--gradient-soft), var(--bg-2)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          {/* diagonal accent hairlines (cvite-like) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-10 hidden sm:block" style={{ width: 1, background: 'rgba(var(--accent-rgb),0.18)', transform: 'rotate(18deg)' }} />
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-20 hidden sm:block" style={{ width: 1, background: 'rgba(var(--accent-rgb),0.12)', transform: 'rotate(18deg)' }} />

          <div className="p-5 sm:p-6 text-center sm:text-start">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <span className="eyebrow self-center sm:self-auto shrink-0">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> {t('lp_hero_offer_badge')}
              </span>
              <span className="text-base sm:text-lg font-extrabold" style={{ color: 'var(--text-primary)' }}>
                {t('lp_hero_offer_title')}
              </span>
            </div>

            <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t('lp_hero_offer_sub')}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center sm:justify-start gap-x-6 gap-y-2">
              {[t('lp_hero_offer_p1'), t('lp_hero_offer_p2')].map((p) => (
                <span key={p} className="inline-flex items-center gap-2 text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                  <Check className="h-4 w-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                  {p}
                </span>
              ))}
            </div>
          </div>
        </motion.div>

        {/* ── CTAs ── */}
        <motion.div
          initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.3, ease }}
          className="mt-8 flex flex-wrap items-center justify-center gap-3"
        >
          <Button variant="gradient" size="xl" shape="pill" onClick={() => router.push('/login')}>
            {t('lp_hero_cta')}
            <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          </Button>
          <Button variant="outline" size="xl" shape="pill" asChild>
            <a href="#how" className="no-underline">
              <Play className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              {t('lp_hero_cta2')}
            </a>
          </Button>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.38, ease }}
          className="mt-5 text-center text-xs"
          style={{ color: 'var(--text-muted)' }}
        >
          {t('lp_hero_note')}
        </motion.p>

        {/* ── Big tilted product shot with play button ── */}
        <motion.div
          initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.32, ease }}
          className="relative mx-auto mt-14 sm:mt-20"
          style={{ maxWidth: 1040, perspective: 1300 }}
        >
          <div
            style={{
              transform: `rotateX(4deg) rotateY(${lang === 'ar' ? 17 : -17}deg) rotateZ(${lang === 'ar' ? -1 : 1}deg)`,
              filter: 'drop-shadow(0 36px 70px rgba(2,8,20,0.55)) drop-shadow(0 0 26px rgba(var(--accent-rgb),0.22))',
            }}
          >
            <ProductShot />
          </div>

          {/* play button overlay */}
          <a
            href="#how"
            aria-label={t('lp_hero_watch')}
            className="group absolute left-1/2 top-1/2 grid place-items-center rounded-full no-underline"
            style={{
              width: 84,
              height: 84,
              transform: 'translate(-50%, -50%)',
              background: 'var(--gradient-brand)',
              boxShadow: '0 14px 40px rgba(var(--accent-rgb),0.50)',
            }}
          >
            <span aria-hidden="true" className="absolute inset-0 rounded-full" style={{ boxShadow: '0 0 0 10px rgba(var(--accent-rgb),0.16)' }} />
            <Play className="h-7 w-7 rtl:-scale-x-100 transition-transform duration-200 group-hover:scale-110" style={{ color: '#fff', fill: '#fff' }} aria-hidden="true" />
          </a>
        </motion.div>
      </div>
    </section>
  )
}
