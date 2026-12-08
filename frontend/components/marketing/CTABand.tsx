'use client'

import { useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Play } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { SplitWords } from './motion/SplitWords'
import { Magnetic } from './motion/Magnetic'
import { gsap, prefersReducedMotion, useIsoLayoutEffect } from './motion/gsap'

const SHOTS = ['dashboard', 'studio-video', 'dubbing', 'transcription', 'studio-photo', 'shorts', 'projects']
const COUNT = 28

/**
 * The closing call to action inside a wheel of app screens: the wheel turns slowly, a little
 * faster while the page scrolls, and only its sides show around the headline.
 */
export function CTABand() {
  const { t } = useTranslation()
  const router = useRouter()
  const wheel = useRef<HTMLDivElement>(null)
  const section = useRef<HTMLElement>(null)

  useIsoLayoutEffect(() => {
    const el = wheel.current
    if (!el || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      const spin = gsap.to(el, { rotation: 360, duration: 140, ease: 'none', repeat: -1 })
      gsap.to(spin, {
        timeScale: 6, ease: 'none',
        scrollTrigger: { trigger: section.current, start: 'top bottom', end: 'bottom top', scrub: 1, onLeave: () => spin.timeScale(1), onLeaveBack: () => spin.timeScale(1) },
      })
    }, section.current ?? undefined)
    return () => ctx.revert()
  }, [])

  return (
    <section ref={section} className="relative overflow-hidden" style={{ height: 'clamp(560px, 62vw, 820px)' }}>
      <div
        ref={wheel}
        aria-hidden="true"
        className="absolute left-1/2 top-1/2"
        style={{ ['--r' as string]: 'clamp(330px, 44vw, 700px)', width: 0, height: 0 }}
      >
        {Array.from({ length: COUNT }, (_, i) => {
          const angle = (360 / COUNT) * i
          return (
            <div
              key={i}
              className="absolute overflow-hidden"
              style={{
                width: 'clamp(96px, 10.5vw, 160px)',
                aspectRatio: '16 / 10',
                transform: `translate(-50%, -50%) rotate(${angle}deg) translateX(var(--r))`,
                borderRadius: 4,
                border: '1px solid var(--panel-border)',
                background: 'var(--bg-1)',
                boxShadow: '0 12px 30px rgba(0,0,0,0.3)',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/screenshots/noir/${SHOTS[i % SHOTS.length]}.png`} alt="" loading="lazy" className="block h-full w-full object-cover object-top" />
            </div>
          )
        })}
      </div>

      {/* Fade the wheel out behind the copy */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(closest-side, var(--bg-0) 55%, transparent 100%)', opacity: 0.9 }} />

      <div className="relative z-10 flex h-full flex-col items-center justify-center px-6 text-center">
        <SplitWords className="display-2 max-w-lg" style={{ color: 'var(--text-primary)' }} parts={[t('lp_cta_title')]} />
        <p className="lead mt-4 max-w-md">{t('lp_cta_sub')}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Magnetic>
            <button
              type="button"
              onClick={() => router.push('/login')}
              className="inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-semibold"
              style={{ background: 'var(--accent-solid)', color: 'var(--on-accent)', boxShadow: '0 12px 34px rgba(var(--accent-rgb),0.35)' }}
            >
              {t('lp_cta_btn')}
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </Magnetic>
          <a
            href="#how"
            className="inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-semibold no-underline"
            style={{ border: '1px solid var(--panel-border)', color: 'var(--text-primary)', background: 'var(--panel-bg)' }}
          >
            <Play className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
            {t('lp_hero_cta2')}
          </a>
        </div>
      </div>
    </section>
  )
}
