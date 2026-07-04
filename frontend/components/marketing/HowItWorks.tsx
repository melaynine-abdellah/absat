'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import {
  LayoutTemplate, Upload, Languages, AudioLines, Wand2, Send, ArrowRight,
} from 'lucide-react'
import { useTranslation, type DictKey } from '@/lib/i18n'

const ease = [0.22, 1, 0.36, 1] as const
const INTERVAL = 3800

type Step = {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  t: DictKey; d: DictKey; img: string
}
const STEPS: Step[] = [
  { icon: LayoutTemplate, t: 'lp_step_1_t', d: 'lp_step_1_d', img: '/screenshots/step-1.png' },
  { icon: Upload,         t: 'lp_step_2_t', d: 'lp_step_2_d', img: '/screenshots/step-2.png' },
  { icon: Languages,      t: 'lp_step_3_t', d: 'lp_step_3_d', img: '/screenshots/step-3.png' },
  { icon: AudioLines,     t: 'lp_step_4_t', d: 'lp_step_4_d', img: '/screenshots/step-4.png' },
  { icon: Wand2,          t: 'lp_step_5_t', d: 'lp_step_5_d', img: '/screenshots/step-5.png' },
  { icon: Send,           t: 'lp_step_6_t', d: 'lp_step_6_d', img: '/screenshots/step-6.png' },
]

/** Faux preview shown until a real screenshot is dropped into /public/screenshots. */
function FauxPreview({ index }: { index: number }) {
  const { icon: Icon } = STEPS[index]
  return (
    <div className="relative h-full w-full overflow-hidden">
      <div aria-hidden="true" className="absolute inset-0" style={{ background: 'var(--gradient-mesh)', opacity: 0.5 }} />
      <div aria-hidden="true" className="absolute inset-0" style={{ background: 'radial-gradient(60% 55% at 50% 35%, rgba(var(--accent-rgb),0.22), transparent 70%)' }} />
      <div className="relative z-10 grid place-items-center h-full p-8">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.4, ease }}
          className="grid place-items-center rounded-3xl"
          style={{
            width: 108, height: 108, background: 'var(--gradient-brand)',
            boxShadow: '0 18px 50px rgba(var(--accent-rgb),0.45), inset 0 1px 0 rgba(255,255,255,0.4)',
            border: '1px solid rgba(255,255,255,0.3)',
          }}
        >
          <Icon className="h-12 w-12" style={{ color: '#fff' }} aria-hidden="true" />
        </motion.div>
      </div>
      <div aria-hidden="true" className="absolute top-6 start-6 end-6 space-y-2 opacity-70">
        <div className="h-2.5 rounded-full" style={{ width: '38%', background: 'rgba(var(--accent-rgb),0.5)' }} />
        <div className="h-2 rounded-full" style={{ width: '64%', background: 'var(--border-active)' }} />
      </div>
    </div>
  )
}

/** Real screenshot with graceful fallback to the faux preview on 404/error. */
function StepPreview({ index }: { index: number }) {
  const [errored, setErrored] = useState(false)
  const { img, t } = STEPS[index]

  if (errored) return <FauxPreview index={index} />
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={img}
      alt=""
      onError={() => setErrored(true)}
      className="h-full w-full object-cover object-top"
      style={{ display: 'block' }}
      data-step={t}
    />
  )
}

export function HowItWorks() {
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  const [active, setActive] = useState(2)
  const [paused, setPaused] = useState(false)

  // auto-cycle; resets on every active change (manual or auto), pauses on hover/focus
  useEffect(() => {
    if (reduceMotion || paused) return
    const id = setInterval(() => setActive((a) => (a + 1) % STEPS.length), INTERVAL)
    return () => clearInterval(id)
  }, [active, paused, reduceMotion])

  return (
    <section id="how" className="section scroll-mt-24" style={{ background: 'var(--bg-1)' }}>
      <div className="landing-shell">
        <div className="max-w-2xl mx-auto text-center mb-12 md:mb-16">
          <span className="eyebrow">{t('lp_steps_eyebrow')}</span>
          <h2 className="display-2 mt-5" style={{ color: 'var(--text-primary)' }}>{t('lp_steps_title')}</h2>
          <p className="lead mt-4">{t('lp_steps_sub')}</p>
        </div>

        <div
          className="grid lg:grid-cols-[minmax(0,420px)_1fr] gap-5 rounded-3xl p-3 sm:p-4"
          style={{ background: 'var(--bg-2)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-soft)' }}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={() => setPaused(false)}
        >
          {/* ── Step list ── */}
          <div role="tablist" aria-label={t('lp_steps_title')} className="flex flex-col gap-2">
            {STEPS.map((s, i) => {
              const on = i === active
              const Icon = s.icon
              return (
                <button
                  key={s.t}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setActive(i)}
                  className="relative flex items-center gap-3 rounded-2xl px-4 py-3.5 text-start transition-all duration-200 overflow-hidden"
                  style={{
                    background: on ? 'var(--accent-dim)' : 'transparent',
                    border: `1px solid ${on ? 'rgba(var(--accent-rgb),0.35)' : 'transparent'}`,
                  }}
                  onMouseEnter={(e) => { if (!on) e.currentTarget.style.background = 'var(--bg-3)' }}
                  onMouseLeave={(e) => { if (!on) e.currentTarget.style.background = 'transparent' }}
                >
                  <span
                    className="grid place-items-center rounded-xl shrink-0 transition-colors"
                    style={{
                      width: 36, height: 36,
                      background: on ? 'var(--accent)' : 'var(--bg-3)',
                      color: on ? '#fff' : 'var(--text-muted)',
                    }}
                    aria-hidden="true"
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold truncate" style={{ color: on ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                      {t(s.t)}
                    </span>
                  </span>
                  {on && <ArrowRight className="h-4 w-4 rtl:-scale-x-100 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />}

                  {/* auto-advance progress bar */}
                  {on && !reduceMotion && !paused && (
                    <motion.span
                      key={active}
                      aria-hidden="true"
                      className="absolute bottom-0 start-0 h-[3px] rounded-full"
                      style={{ background: 'var(--accent)' }}
                      initial={{ width: '0%' }}
                      animate={{ width: '100%' }}
                      transition={{ duration: INTERVAL / 1000, ease: 'linear' }}
                    />
                  )}
                </button>
              )
            })}
          </div>

          {/* ── Preview panel ── */}
          <div
            className="relative rounded-2xl overflow-hidden flex flex-col"
            style={{ background: 'var(--bg-1)', border: '1px solid var(--border-subtle)' }}
          >
            <div className="relative flex-1" style={{ minHeight: 'clamp(280px, 30vw, 380px)' }}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="absolute inset-0"
                >
                  <StepPreview index={active} />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* caption bar */}
            <div className="relative z-10 p-5 sm:p-6" style={{ borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-2)' }}>
              <span className="inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider mb-2"
                style={{ background: 'var(--accent-dim)', color: 'var(--accent)' }}>
                {t('lp_step_badge')} {active + 1}
              </span>
              <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{t(STEPS[active].t)}</h3>
              <p className="text-sm mt-1.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t(STEPS[active].d)}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
