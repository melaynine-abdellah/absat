'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { useTranslation, DictKey } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { ISO_SCENES, type IsoScene } from './motion/IsoScenes'
import { SplitWords } from './motion/SplitWords'
import { gsap, prefersReducedMotion, useIsoLayoutEffect } from './motion/gsap'


/* ── Count-up for numeric stats ─────────────────────────────────────────── */
function CountUp({ to, suffix = '', decimals = 0 }: { to: number; suffix?: string; decimals?: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    let raf = 0
    const start = performance.now()
    const dur = 1100
    const step = (now: number) => {
      const p = Math.min((now - start) / dur, 1)
      const e = 1 - Math.pow(1 - p, 3)
      setV(to * e)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to])
  return <>{v.toFixed(decimals)}{suffix}</>
}

type Stat = { key: DictKey } & ({ num: number; suffix: string; decimals?: number } | { text: string })
const STATS: Stat[] = [
  { num: 9, suffix: '+', key: 'lp_stat_tools' },
  { text: 'FR · ع',      key: 'lp_stat_langs' },
  { text: '24/7',        key: 'lp_stat_ai' },
  { num: 99.9, suffix: '%', decimals: 1, key: 'lp_stat_uptime' },
]


type Feature = { scene: IsoScene; t: DictKey; d: DictKey; span: string }

/** Two rows of three, wide–mid–narrow then narrow–mid–wide (12 columns). */
const FEATURES: Feature[] = [
  { scene: 'templates',     t: 'lp_feat_tmpl_t',      d: 'lp_feat_tmpl_d',      span: 'lg:col-span-5' },
  { scene: 'media',         t: 'lp_feat_media_t',     d: 'lp_feat_media_d',     span: 'lg:col-span-4' },
  { scene: 'transcription', t: 'lp_feat_trans_t',     d: 'lp_feat_trans_d',     span: 'lg:col-span-3' },
  { scene: 'translation',   t: 'lp_feat_translate_t', d: 'lp_feat_translate_d', span: 'lg:col-span-3' },
  { scene: 'dubbing',       t: 'lp_feat_dub_t',       d: 'lp_feat_dub_d',       span: 'lg:col-span-4' },
  { scene: 'ai',            t: 'lp_feat_ai_t',        d: 'lp_feat_ai_d',        span: 'lg:col-span-5' },
]

/**
 * The features as a hairline grid of isometric line drawings, one accent part in each. The
 * blocks of a drawing rise into place when the grid scrolls in; the accent part floats, and lifts
 * higher while its cell is hovered.
 */
export function FeatureGrid() {
  const { t } = useTranslation()
  const router = useRouter()
  const grid = useRef<HTMLDivElement>(null)

  useIsoLayoutEffect(() => {
    const el = grid.current
    if (!el || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-cell]', el).forEach((cell) => {
        const boxes = cell.querySelectorAll('[data-iso-box]')
        gsap.from(boxes, {
          y: 26, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.05,
          scrollTrigger: { trigger: cell, start: 'top 82%', once: true },
        })
        const hot = cell.querySelectorAll('[data-float]')
        if (!hot.length) return
        const bob = gsap.to(hot, { y: -5, duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1 })
        cell.addEventListener('pointerenter', () => { bob.pause(); gsap.to(hot, { y: -16, duration: 0.6, ease: 'expo.out', overwrite: 'auto' }) })
        cell.addEventListener('pointerleave', () => { gsap.to(hot, { y: 0, duration: 0.9, ease: 'elastic.out(1, 0.5)', overwrite: 'auto', onComplete: () => { bob.restart(true) } }) })
      })
    }, el)
    return () => ctx.revert()
  }, [])

  return (
    <section id="features" className="section scroll-mt-24">
      <div className="landing-shell">
        {/* Stat strip */}
        <div
          className="grid grid-cols-2 md:grid-cols-4 gap-px overflow-hidden mb-16 md:mb-24"
          style={{ background: 'var(--panel-border)', border: '1px solid var(--panel-border)', borderRadius: 4 }}
        >
          {STATS.map((s) => (
            <div key={s.key} className="flex flex-col items-center justify-center text-center py-7 px-3" style={{ background: 'var(--bg-0)' }}>
              <span className="display-2 tabular-nums !font-black" style={{ color: 'var(--text-primary)' }}>
                {'num' in s ? <CountUp to={s.num} suffix={s.suffix} decimals={s.decimals} /> : s.text}
              </span>
              <span className="mt-1.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>{t(s.key)}</span>
            </div>
          ))}
        </div>

        {/* Section header */}
        <div className="mb-10 md:mb-14 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <SplitWords className="display-2 max-w-xl" style={{ color: 'var(--text-primary)' }} parts={[t('lp_features_title')]} />
          <p className="lead max-w-sm">{t('lp_features_sub')}</p>
        </div>

        {/* Hairline grid */}
        <div
          ref={grid}
          className="iso-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-px overflow-hidden"
          style={{ background: 'var(--panel-border)', border: '1px solid var(--panel-border)', borderRadius: 4 }}
        >
          {FEATURES.map((f) => {
            const Drawing = ISO_SCENES[f.scene]
            return (
              <article key={f.t} data-cell className={`flex flex-col justify-between gap-6 p-7 sm:p-9 ${f.span}`} style={{ background: 'var(--bg-0)', minHeight: 360 }}>
                <div className="mx-auto h-[210px] w-full max-w-[340px]">
                  <Drawing />
                </div>
                <div>
                  <h3 className="text-[16px] font-semibold" style={{ color: 'var(--text-primary)' }}>{t(f.t)}</h3>
                  <p className="mt-2 max-w-[34ch] text-[14px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t(f.d)}</p>
                </div>
              </article>
            )
          })}
        </div>

        {/* CTA */}
        <div className="mt-12 flex justify-center">
          <Button variant="gradient" size="xl" shape="pill" onClick={() => router.push('/login')}>
            {t('lp_hero_cta')}
            <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  )
}
