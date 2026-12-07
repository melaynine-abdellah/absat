'use client'

import { useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { useTranslation, type DictKey } from '@/lib/i18n'
import { SplitWords } from './motion/SplitWords'
import { gsap, ScrollTrigger, prefersReducedMotion, useIsoLayoutEffect } from './motion/gsap'

const ROWS: Array<{ eyebrow: DictKey; title: DictKey; desc: DictKey; img: string }> = [
  { eyebrow: 'lp_show_video_eyebrow',  title: 'lp_show_video_t',  desc: 'lp_show_video_d',  img: '/screenshots/noir/studio-video.png' },
  { eyebrow: 'lp_show_audio_eyebrow',  title: 'lp_show_audio_t',  desc: 'lp_show_audio_d',  img: '/screenshots/noir/transcription.png' },
  { eyebrow: 'lp_show_design_eyebrow', title: 'lp_show_design_t', desc: 'lp_show_design_d', img: '/screenshots/noir/studio-photo.png' },
]
const BULLETS: DictKey[] = ['lp_show_bullet1', 'lp_show_bullet2', 'lp_show_bullet3']

/** Where a screen sits `depth` places behind the front one. */
function place(depth: number) {
  if (depth < 0) return { yPercent: 70, scale: 1.04, opacity: 0, filter: 'brightness(1)' }
  return { yPercent: -depth * 9, scale: 1 - depth * 0.08, opacity: depth > 2 ? 0 : 1, filter: `brightness(${1 - depth * 0.28})` }
}

/**
 * The three studios as a depth stack of screens: the section pins while the page scrolls, the
 * front screen drops away and the next one comes forward, and the text beside it follows.
 */
export function Showcase() {
  const { t } = useTranslation()
  const root = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)

  useIsoLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const cards = gsap.utils.toArray<HTMLElement>('[data-screen]', el)
    const ctx = gsap.context(() => {
      cards.forEach((c, i) => gsap.set(c, { ...place(i), zIndex: 10 - i, transformOrigin: '50% 0%' }))
      if (prefersReducedMotion() || window.innerWidth < 768) return
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el,
          start: 'top top',
          end: `+=${(ROWS.length - 1) * 85}%`,
          pin: true,
          scrub: 0.6,
          onUpdate: (self) => setActive(Math.min(ROWS.length - 1, Math.round(self.progress * (ROWS.length - 1)))),
        },
      })
      for (let step = 1; step < ROWS.length; step++) {
        cards.forEach((c, i) => tl.to(c, { ...place(i - step), ease: 'power2.inOut', duration: 1 }, step - 1))
      }
    }, el)
    return () => { ctx.revert(); ScrollTrigger.refresh() }
  }, [])

  const row = ROWS[active]

  return (
    <section className="relative">
      <div ref={root} className="landing-shell flex min-h-screen flex-col justify-center py-16">
        <div className="mb-10 flex flex-col gap-3 md:mb-14 md:flex-row md:items-end md:justify-between">
          <SplitWords className="display-2 max-w-xl" style={{ color: 'var(--text-primary)' }} parts={[t('lp_show_title')]} />
          <p className="lead max-w-sm">{t('lp_show_sub')}</p>
        </div>

        <div className="grid items-center gap-10 md:grid-cols-[0.8fr_1.4fr]">
          <div aria-live="polite">
            <div className="flex gap-2 mb-5">
              {ROWS.map((r, i) => (
                <span key={r.title} className="h-1 rounded-full transition-all duration-500" style={{ width: i === active ? 36 : 14, background: i === active ? 'var(--accent)' : 'var(--panel-border)' }} />
              ))}
            </div>
            <span className="text-[12px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--accent)' }}>{t(row.eyebrow)}</span>
            <h3 key={row.title} className="mt-3 text-[26px] sm:text-[32px] font-bold leading-tight" style={{ color: 'var(--text-primary)' }}>{t(row.title)}</h3>
            <p className="mt-4 text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t(row.desc)}</p>
            <ul className="mt-6 space-y-2.5">
              {BULLETS.map((b) => (
                <li key={b} className="flex items-center gap-2.5 text-[14px]" style={{ color: 'var(--text-secondary)' }}>
                  <Check className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                  {t(b)}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative" style={{ aspectRatio: '1600 / 1000', marginTop: '9%' }}>
            {ROWS.map((r) => (
              <figure
                key={r.img}
                data-screen
                className="absolute inset-0 m-0 overflow-hidden"
                style={{ borderRadius: 14, border: '1px solid var(--panel-border)', background: 'var(--bg-1)', boxShadow: '0 30px 70px rgba(0,0,0,0.4)' }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.img} alt={t(r.title)} loading="lazy" className="block h-full w-full object-cover object-top" />
              </figure>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
