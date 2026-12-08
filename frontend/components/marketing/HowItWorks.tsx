'use client'

import { useRef } from 'react'
import { LayoutTemplate, Upload, Languages, AudioLines, Wand2, Send } from 'lucide-react'
import { useTranslation, type DictKey } from '@/lib/i18n'
import { SplitWords } from './motion/SplitWords'
import { gsap, prefersReducedMotion, useIsoLayoutEffect } from './motion/gsap'

type Step = {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  t: DictKey; d: DictKey; img: string
}
const STEPS: Step[] = [
  { icon: LayoutTemplate, t: 'lp_step_1_t', d: 'lp_step_1_d', img: '/screenshots/noir/dashboard.png' },
  { icon: Upload,         t: 'lp_step_2_t', d: 'lp_step_2_d', img: '/screenshots/noir/projects.png' },
  { icon: Languages,      t: 'lp_step_3_t', d: 'lp_step_3_d', img: '/screenshots/noir/transcription.png' },
  { icon: AudioLines,     t: 'lp_step_4_t', d: 'lp_step_4_d', img: '/screenshots/noir/dubbing.png' },
  { icon: Wand2,          t: 'lp_step_5_t', d: 'lp_step_5_d', img: '/screenshots/noir/studio-video.png' },
  { icon: Send,           t: 'lp_step_6_t', d: 'lp_step_6_d', img: '/screenshots/noir/studio-photo.png' },
]

/** Sticky offset of the first card and the step between stacked cards (px). */
const TOP = 96
const STEP = 14

/**
 * The workflow as stacking cards: each step sticks a little below the previous one, and the
 * cards underneath sink back (smaller, dimmer) as the next one slides over them.
 */
export function HowItWorks() {
  const { t } = useTranslation()
  const list = useRef<HTMLDivElement>(null)

  useIsoLayoutEffect(() => {
    const el = list.current
    if (!el || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('[data-stack]', el)
      cards.forEach((card, i) => {
        const next = cards[i + 1]
        if (!next) return
        const depth = cards.length - 1 - i
        gsap.fromTo(card.firstElementChild, { scale: 1, filter: 'brightness(1)' }, {
          scale: 1 - Math.min(depth, 3) * 0.035,
          filter: 'brightness(0.72)',
          ease: 'none',
          scrollTrigger: { trigger: next, start: `top ${TOP + (i + 1) * STEP + 380}px`, end: `top ${TOP + (i + 1) * STEP}px`, scrub: true },
        })
      })
    }, el)
    return () => ctx.revert()
  }, [])

  return (
    <section id="how" className="section scroll-mt-24">
      <div className="landing-shell">
        <div className="max-w-2xl mx-auto text-center mb-12 md:mb-16">
          <span className="eyebrow">{t('lp_steps_eyebrow')}</span>
          <SplitWords className="display-2 mt-5" style={{ color: 'var(--text-primary)' }} parts={[t('lp_steps_title')]} />
          <p className="lead mt-4">{t('lp_steps_sub')}</p>
        </div>

        <div ref={list} className="relative">
          {STEPS.map((s, i) => {
            const Icon = s.icon
            return (
              <div key={s.t} data-stack className="sticky pb-6" style={{ top: TOP + i * STEP }}>
                <article
                  className="grid items-stretch gap-0 overflow-hidden md:grid-cols-[0.9fr_1.4fr]"
                  style={{
                    transformOrigin: '50% 0%',
                    borderRadius: 24,
                    border: '1px solid var(--panel-border)',
                    background: 'var(--bg-1)',
                    boxShadow: '0 -18px 50px rgba(0,0,0,0.28)',
                  }}
                >
                  <div className="flex flex-col justify-between gap-8 p-7 sm:p-9">
                    <div className="flex items-center justify-between">
                      <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ background: 'rgba(var(--accent-rgb),0.12)', border: '1px solid rgba(var(--accent-rgb),0.25)' }}>
                        <Icon className="h-5 w-5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                      </span>
                      <span className="noir-mono text-[12px]" style={{ color: 'var(--text-muted)' }}>
                        {t('lp_step_badge')} {String(i + 1).padStart(2, '0')} / {String(STEPS.length).padStart(2, '0')}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-[22px] sm:text-[26px] font-bold leading-tight" style={{ color: 'var(--text-primary)' }}>{t(s.t)}</h3>
                      <p className="mt-3 text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t(s.d)}</p>
                    </div>
                  </div>
                  <div className="relative min-h-[220px] md:min-h-[340px]" style={{ background: 'var(--bg-0)' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s.img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-top" />
                  </div>
                </article>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
