'use client'

import { useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Sparkles, Play, Check } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { SplitWords } from './motion/SplitWords'
import { CardFan } from './motion/CardFan'
import { Magnetic } from './motion/Magnetic'
import { gsap, prefersReducedMotion, useIsoLayoutEffect } from './motion/gsap'

/**
 * Noir hero: the headline rises word by word, the actions fade in after it, and the real app
 * screens open below as a fan of cards (see CardFan).
 */
export function Hero() {
  const { t, lang } = useTranslation()
  const router = useRouter()
  const after = useRef<HTMLDivElement>(null)

  useIsoLayoutEffect(() => {
    if (!after.current || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('[data-rise]', { y: 18, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08, delay: 0.45 })
    }, after.current)
    return () => ctx.revert()
  }, [lang])

  const cards = [
    { src: '/screenshots/noir/studio-photo.png', label: t('nav_studio_photo') },
    { src: '/screenshots/noir/dubbing.png', label: t('nav_dubbing') },
    { src: '/screenshots/noir/dashboard.png', label: t('nav_dashboard') },
    { src: '/screenshots/noir/transcription.png', label: t('nav_transcription') },
    { src: '/screenshots/noir/studio-video.png', label: t('nav_studio_video') },
  ]

  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0"
        style={{ height: 680, background: 'radial-gradient(55% 48% at 50% 0%, rgba(var(--accent-rgb),0.14), transparent 72%)' }}
      />

      <div className="landing-shell relative z-10" style={{ paddingTop: 'clamp(36px, 5vw, 80px)', paddingBottom: 'clamp(24px, 4vw, 56px)' }}>
        <div ref={after} className="mx-auto max-w-3xl text-center">
          <span data-rise className="eyebrow">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> {t('lp_hero_badge')}
          </span>

          <SplitWords
            as="h1"
            immediate
            delay={0.1}
            className="display mt-6"
            style={{ color: 'var(--text-primary)', lineHeight: 1.08 }}
            parts={[t('lp_hero_title1'), { text: t('lp_hero_title_accent'), className: 'text-gradient' }, t('lp_hero_title2')]}
          />

          <p data-rise className="lead mt-6 mx-auto max-w-xl">{t('lp_hero_sub')}</p>

          <div data-rise className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Magnetic>
              <button
                type="button"
                onClick={() => router.push('/login')}
                className="inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-semibold"
                style={{ background: 'var(--accent-solid)', color: 'var(--on-accent)', boxShadow: '0 12px 34px rgba(var(--accent-rgb),0.35)' }}
              >
                {t('lp_hero_cta')}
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

          <div data-rise className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px]" style={{ color: 'var(--text-secondary)' }}>
            {[t('lp_hero_offer_p1'), t('lp_hero_offer_p2')].map((p) => (
              <span key={p} className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                {p}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-12 sm:mt-16">
          <CardFan cards={cards} onCard={() => router.push('/login')} />
        </div>
      </div>
    </section>
  )
}
