'use client'

import { useRef, type CSSProperties, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslation, type DictKey } from '@/lib/i18n'
import { SplitWords } from './motion/SplitWords'
import { ISO_SCENES, type IsoScene } from './motion/IsoScenes'
import { gsap, prefersReducedMotion, useIsoLayoutEffect } from './motion/gsap'

const ROWS: Array<{ label: DictKey; old: DictKey; neu: DictKey }> = [1, 2, 3, 4, 5].map((n) => ({
  label: `lp_cmp_r${n}_label` as DictKey,
  old: `lp_cmp_r${n}_old` as DictKey,
  neu: `lp_cmp_r${n}_new` as DictKey,
}))
const THUMBS = ['dashboard', 'studio-video', 'dubbing', 'transcription', 'studio-photo']

/** The highlighted column is drawn in reverse: page text colour as its background. */
const INVERTED: CSSProperties = {
  background: 'var(--text-primary)',
  color: 'var(--bg-0)',
  ['--iso-fill' as string]: 'var(--text-primary)',
  ['--iso-line' as string]: 'color-mix(in srgb, var(--bg-0) 60%, transparent)',
}

function Drawing({ scene, className }: { scene: IsoScene; className: string }) {
  const Scene = ISO_SCENES[scene]
  return <div data-cmp-iso className={className}><Scene /></div>
}

function Lines({ items, dim }: { items: ReactNode[]; dim: string }) {
  return (
    <ul className="space-y-2.5 text-[14px]">
      {items.map((it, i) => (
        <li key={i} style={i > 2 ? { color: dim } : undefined}>{it}</li>
      ))}
    </ul>
  )
}

/**
 * Separate tools against Absat, laid out as plan cards in a hairline grid: Absat in reverse,
 * separate tools beside it, and the two studios that come with it stacked on the right.
 */
export function Comparison() {
  const { t } = useTranslation()
  const router = useRouter()
  const root = useRef<HTMLDivElement>(null)

  useIsoLayoutEffect(() => {
    const el = root.current
    if (!el || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.from('[data-cmp-cell]', {
        y: 40, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08,
        scrollTrigger: { trigger: el, start: 'top 78%', once: true },
      })
      gsap.from('[data-cmp-iso] [data-iso-box]', {
        y: -18, opacity: 0, duration: 0.8, ease: 'back.out(2)', stagger: 0.06, delay: 0.25,
        scrollTrigger: { trigger: el, start: 'top 78%', once: true },
      })
    }, el)
    return () => ctx.revert()
  }, [])

  const muted = 'var(--text-muted)'
  const invMuted = 'color-mix(in srgb, var(--bg-0) 55%, transparent)'

  return (
    <section id="why" className="section scroll-mt-24">
      <div ref={root} className="landing-shell">
        <div className="mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <SplitWords className="display-2 max-w-xl" style={{ color: 'var(--text-primary)' }} parts={[t('lp_cmp2_title')]} />
            <div className="mt-5 flex items-center gap-3">
              <span className="flex">
                {THUMBS.map((s, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={s} src={`/screenshots/noir/${s}.png`} alt="" className="h-8 w-8 object-cover object-left-top" style={{ marginInlineStart: i ? -8 : 0, border: '2px solid var(--bg-0)' }} />
                ))}
              </span>
              <span className="text-[14px]" style={{ color: 'var(--text-secondary)' }}>{t('lp_cmp2_join')}</span>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-3" style={{ border: '1px solid var(--panel-border)' }}>
          {/* Absat */}
          <div data-cmp-cell className="flex flex-col p-8" style={INVERTED}>
            <div className="flex items-start justify-between">
              <span className="text-[14px]">{t('lp_cmp_new_head')}</span>
              <span className="px-2.5 py-1 text-[12px]" style={{ background: 'var(--accent-solid)', color: 'var(--on-accent)' }}>{t('lp_cmp2_badge')}</span>
            </div>
            <Drawing scene="unified" className="mx-auto my-8 h-[130px] w-[170px]" />
            <div className="flex flex-wrap items-baseline gap-x-2.5">
              <span className="text-[32px] font-semibold leading-none">{t('lp_cmp_r1_new')}</span>
              <s className="text-[15px]" style={{ color: invMuted }}>{t('lp_cmp_r1_old')}</s>
            </div>
            <span className="mt-2 text-[14px]" style={{ color: 'var(--accent)' }}>{t('lp_cmp2_setup')}</span>
            <p className="mb-6 mt-6 text-[14px]">{t('lp_cmp2_new_desc')}</p>
            <Lines dim={invMuted} items={ROWS.slice(1).map((r) => <>{t(r.label)} · {t(r.neu)}</>)} />
            <button
              type="button"
              onClick={() => router.push('/login')}
              className="mt-auto h-12 w-full pt-0 text-[14px] font-semibold"
              style={{ background: 'var(--accent-solid)', color: 'var(--on-accent)', marginTop: 40 }}
            >
              {t('lp_cmp2_cta_new')}
            </button>
          </div>

          {/* Separate tools */}
          <div data-cmp-cell className="flex flex-col p-8" style={{ background: 'var(--bg-1)', borderInlineStart: '1px solid var(--panel-border)' }}>
            <span className="text-[14px]" style={{ color: 'var(--text-secondary)' }}>{t('lp_cmp_old_head')}</span>
            <Drawing scene="separate" className="mx-auto my-8 h-[130px] w-[170px]" />
            <span className="text-[32px] font-semibold leading-none" style={{ color: 'var(--text-primary)' }}>{t('lp_cmp_r1_old')}</span>
            <span className="mt-2 text-[14px]" style={{ color: muted }}>{t('lp_cmp2_setup')}</span>
            <p className="mb-6 mt-6 text-[14px]" style={{ color: 'var(--text-secondary)' }}>{t('lp_cmp2_old_desc')}</p>
            <div style={{ color: 'var(--text-primary)' }}>
              <Lines dim={muted} items={ROWS.slice(1).map((r) => <>{t(r.label)} · {t(r.old)}</>)} />
            </div>
            <a
              href="#how"
              className="flex h-12 w-full items-center justify-center text-[14px] font-semibold no-underline"
              style={{ background: 'var(--bg-3, var(--panel-bg))', color: 'var(--text-primary)', border: '1px solid var(--panel-border)', marginTop: 40 }}
            >
              {t('lp_cmp2_cta_old')}
            </a>
          </div>

          {/* The two studios */}
          <div className="grid" style={{ borderInlineStart: '1px solid var(--panel-border)' }}>
            {([
              { title: 'lp_cmp2_video_t', desc: 'lp_cmp2_video_d', scene: 'videoKit' },
              { title: 'lp_cmp2_photo_t', desc: 'lp_cmp2_photo_d', scene: 'photoKit' },
            ] as const).map((k, i) => (
              <div key={k.title} data-cmp-cell className="flex flex-col p-8" style={{ background: 'var(--bg-1)', borderTop: i ? '1px solid var(--panel-border)' : undefined }}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="text-[14px]" style={{ color: 'var(--text-secondary)' }}>{t(k.title)}</span>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-[28px] font-semibold leading-none" style={{ color: 'var(--text-primary)' }}>{t('lp_cmp2_included')}</span>
                    </div>
                  </div>
                  <Drawing scene={k.scene} className="h-[64px] w-[104px] shrink-0" />
                </div>
                <p className="mt-5 text-[14px]" style={{ color: 'var(--text-primary)' }}>{t(k.desc)}</p>
                <p className="mt-2 text-[13px]" style={{ color: muted }}>{t('lp_cmp2_kit_note')}</p>
                <button
                  type="button"
                  onClick={() => router.push('/login')}
                  className="mt-6 h-11 w-full text-[14px] font-semibold"
                  style={{ background: 'var(--bg-3, var(--panel-bg))', color: 'var(--text-primary)', border: '1px solid var(--panel-border)' }}
                >
                  {t('lp_cmp2_open')}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
