'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { Layers, ImageIcon, Mic2, Languages, AudioLines, Wand2, ArrowRight, Plus } from 'lucide-react'
import { useTranslation, DictKey } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import GradientText from '@/components/GradientText'

const ease = [0.22, 1, 0.36, 1] as const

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

/**
 * cvite-style feature grid: each card carries its own accent hue (icon chip +
 * faint matching gradient tint). Colors are design content (kept literal, they
 * read on both light and dark backgrounds).
 */
type Feature = {
  icon: React.ComponentType<{ className?: string }>
  t: DictKey; d: DictKey; k: DictKey; tone: 'accent' | 'neutral'
  img?: string  // file in /public/assets — falls back to the styled icon if missing
}
// Single brand accent + neutral, alternating (middle column neutral) — no rainbow.
const FEATURES: Feature[] = [
  { icon: Layers,     t: 'lp_feat_tmpl_t',      d: 'lp_feat_tmpl_d',      k: 'lp_feat_tmpl_k',      tone: 'accent',  img: 'pc.png'      },
  { icon: ImageIcon,  t: 'lp_feat_media_t',     d: 'lp_feat_media_d',     k: 'lp_feat_media_k',     tone: 'neutral', img: 'cam.png'     },
  { icon: Mic2,       t: 'lp_feat_trans_t',     d: 'lp_feat_trans_d',     k: 'lp_feat_trans_k',     tone: 'accent',  img: 'mic.png'     },
  { icon: Languages,  t: 'lp_feat_translate_t', d: 'lp_feat_translate_d', k: 'lp_feat_translate_k', tone: 'accent'                     },
  { icon: AudioLines, t: 'lp_feat_dub_t',       d: 'lp_feat_dub_d',       k: 'lp_feat_dub_k',       tone: 'neutral', img: 'speaker.png' },
  { icon: Wand2,      t: 'lp_feat_ai_t',        d: 'lp_feat_ai_d',        k: 'lp_feat_ai_k',        tone: 'accent',  img: 'robot.png'   },
]

/** The styled 3D icon object — used for tools without a product image (and as image fallback). */
function IconObject({ Icon }: { Icon: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="feat-3d">
      <div className="feat-float">
        <span className="feat-cast" aria-hidden="true" />
        <div className="feat-tilt">
          <span className="feat-obj">
            <Icon aria-hidden="true" />
          </span>
        </div>
      </div>
    </div>
  )
}

export function FeatureGrid() {
  const { t } = useTranslation()
  const router = useRouter()
  const [failed, setFailed] = useState<Record<string, boolean>>({})

  return (
    <section id="features" className="section scroll-mt-24">
      <div className="landing-shell">
        {/* Stat strip */}
        <div
          className="grid grid-cols-2 md:grid-cols-4 gap-px rounded-3xl overflow-hidden mb-16 md:mb-24"
          style={{ background: 'var(--border-subtle)', border: '1px solid var(--border-subtle)' }}
        >
          {STATS.map((s) => (
            <div key={s.key} className="flex flex-col items-center justify-center text-center py-7 px-3" style={{ background: 'var(--bg-2)' }}>
              <GradientText
                className="display-2 tabular-nums !font-black"
                colors={['#156D9E', '#3FB1DE', '#5FC2EE', '#156D9E']}
                animationSpeed={7}
              >
                {'num' in s ? <CountUp to={s.num} suffix={s.suffix} decimals={s.decimals} /> : s.text}
              </GradientText>
              <span className="mt-1.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>{t(s.key)}</span>
            </div>
          ))}
        </div>

        {/* Section header */}
        <div className="max-w-2xl mx-auto text-center mb-12 md:mb-16">
          <span className="eyebrow">{t('lp_features_eyebrow')}</span>
          <h2 className="display-2 mt-5" style={{ color: 'var(--text-primary)' }}>{t('lp_features_title')}</h2>
          <p className="lead mt-4">{t('lp_features_sub')}</p>
        </div>

        {/* Marketplace-style cards: a bold product image (or styled icon) on a tinted tile */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
          {FEATURES.map(({ icon: Icon, t: title, d, k, tone, img }, i) => {
            const showImg = !!img && !failed[img]
            const isAccent = tone === 'accent'
            return (
            <motion.article
              key={title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: (i % 3) * 0.06, ease }}
              className={`feat-card group relative overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-1.5${isAccent ? '' : ' is-neutral'}`}
              style={{
                borderRadius: 22,
                border: '1px solid var(--border-subtle)',
                boxShadow: 'var(--shadow-soft)',
                ['--hue' as string]: 'var(--accent-rgb)',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = isAccent ? 'rgba(var(--accent-rgb), 0.45)' : 'var(--border-active)' }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-subtle)' }}
            >
              <Plus className="feat-mark h-4 w-4 rotate-45" aria-hidden="true" />

              {/* Upper stage — product photo (fades into the tile) or styled icon */}
              <div className="feat-stage">
                {showImg ? (
                  <span className="feat-photo">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/assets/${img}`} alt="" loading="lazy" onError={() => setFailed((f) => ({ ...f, [img!]: true }))} />
                  </span>
                ) : (
                  <IconObject Icon={Icon} />
                )}
              </div>

              {/* Frosted, faded-blur text footer */}
              <div className="feat-foot">
                <span
                  className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] mb-2"
                  style={{ color: isAccent ? 'var(--accent)' : 'var(--text-muted)' }}
                >
                  {t(k)}
                </span>
                <h3 className="text-base sm:text-lg font-bold mb-2" style={{ color: 'var(--text-primary)' }}>{t(title)}</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t(d)}</p>
              </div>
            </motion.article>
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
