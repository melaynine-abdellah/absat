'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation, type DictKey } from '@/lib/i18n'
import { templatesApi } from '@/lib/api'
import { SplitWords } from './motion/SplitWords'
import { gsap, prefersReducedMotion, useIsoLayoutEffect } from './motion/gsap'

/** Faux template variants — each renders a distinct mini layout preview. */
type Variant = 'headline' | 'breaking' | 'quote' | 'social' | 'guest' | 'video' | 'podcast' | 'promo'

type ShowItem = {
  id: string | number
  title: string
  variant: Variant
  accent: string
  thumbnail: string | null
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

/** Fallback cards (shown while loading or if the API is unreachable). */
const FALLBACK: Array<{ name: DictKey; variant: Variant; accent: string }> = [
  { name: 'lp_tpl_c1', variant: 'headline', accent: '#2D8FC4' },
  { name: 'lp_tpl_c2', variant: 'breaking', accent: '#F43F5E' },
  { name: 'lp_tpl_c3', variant: 'quote',    accent: '#8B5CF6' },
  { name: 'lp_tpl_c4', variant: 'social',   accent: '#10B981' },
  { name: 'lp_tpl_c5', variant: 'guest',    accent: '#F59E0B' },
  { name: 'lp_tpl_c6', variant: 'video',    accent: '#06B6D4' },
  { name: 'lp_tpl_c7', variant: 'podcast',  accent: '#EC4899' },
  { name: 'lp_tpl_c8', variant: 'promo',    accent: '#6366F1' },
]

const VARIANTS: Variant[] = ['headline', 'breaking', 'quote', 'social', 'guest', 'video', 'podcast', 'promo']
function isVariant(v: unknown): v is Variant {
  return typeof v === 'string' && (VARIANTS as string[]).includes(v)
}

function resolveThumb(t: string | null): string | null {
  if (!t) return null
  return /^https?:\/\//.test(t) ? t : `${API_BASE}${t}`
}

function Preview({ variant, accent }: { variant: Variant; accent: string }) {
  const soft = `${accent}29` // ~16% alpha (8-digit hex)
  const line = (w: string, op = 1) => (
    <div className="h-1.5 rounded-full" style={{ width: w, background: 'var(--border-active)', opacity: op }} />
  )

  return (
    <div className="h-full w-full p-3.5 flex flex-col gap-2" style={{ background: 'var(--bg-2)' }}>
      {variant === 'breaking' ? (
        <div className="rounded-md px-2 py-1 text-[9px] font-black uppercase tracking-wider w-fit" style={{ background: accent, color: '#fff' }}>● LIVE</div>
      ) : (
        <div className="h-1.5 rounded-full" style={{ width: '34%', background: accent }} />
      )}

      <div className="rounded-lg w-full" style={{ height: '42%', background: variant === 'quote' ? soft : `linear-gradient(135deg, ${accent} 0%, ${soft} 130%)` }}>
        {variant === 'video' && (
          <div className="h-full grid place-items-center">
            <span className="grid place-items-center rounded-full" style={{ width: 26, height: 26, background: 'rgba(255,255,255,0.85)' }}>
              <span style={{ width: 0, height: 0, borderTop: '5px solid transparent', borderBottom: '5px solid transparent', borderInlineStart: `8px solid ${accent}`, marginInlineStart: 2 }} />
            </span>
          </div>
        )}
        {variant === 'quote' && (
          <div className="h-full grid place-items-center px-3">
            <span className="text-2xl font-black leading-none" style={{ color: accent }}>“</span>
          </div>
        )}
        {variant === 'podcast' && (
          <div className="h-full flex items-end gap-0.5 px-3 pb-2">
            {[5, 9, 4, 11, 6, 8, 3, 10, 5].map((h, i) => <span key={i} className="flex-1 rounded-full" style={{ height: h * 2, background: 'rgba(255,255,255,0.85)' }} />)}
          </div>
        )}
      </div>

      <div className="space-y-1.5 mt-0.5">
        {line('80%')}
        {line('60%', 0.7)}
      </div>

      <div className="mt-auto flex items-center gap-1.5">
        <span className="w-4 h-4 rounded-full" style={{ background: soft }} />
        {line('30%', 0.6)}
      </div>
    </div>
  )
}

/** A template without a thumbnail, drawn as a poster: its own title large, an accent tag. */
function Poster({ title, variant }: { title: string; variant: Variant }) {
  return (
    <div dir="auto" className="relative flex h-full w-full flex-col justify-between p-[7%]" style={{ background: 'linear-gradient(160deg, #1a2420 0%, #0b100e 100%)' }}>
      <div className="flex items-center justify-between">
        <span className="h-[6px] w-[22%] rounded-full" style={{ background: '#FF6B2C' }} />
        <span className="text-[10px] uppercase tracking-[0.2em]" style={{ color: 'rgba(255,255,255,0.45)' }}>{variant}</span>
      </div>
      <div className="text-center font-bold leading-tight" style={{ color: '#fff', fontSize: 'clamp(18px, 2.6vw, 34px)' }}>{title}</div>
      <div className="space-y-1.5">
        <div className="mx-auto h-[5px] w-[60%] rounded-full" style={{ background: 'rgba(255,255,255,0.22)' }} />
        <div className="mx-auto h-[5px] w-[40%] rounded-full" style={{ background: 'rgba(255,255,255,0.14)' }} />
      </div>
    </div>
  )
}

/** Where card `o` places from the front one sits in the carousel. */
function place(o: number) {
  const a = Math.abs(o)
  return {
    xPercent: -50 + o * 46,
    y: a * 18,
    z: -a * 150,
    rotationY: -o * 16,
    opacity: a > 3 ? 0 : 1,
    filter: `brightness(${Math.max(0.35, 1 - a * 0.22)})`,
  }
}

/**
 * Templates as a 3D carousel: the front card faces you, the others recede to the sides. Arrows,
 * the keyboard and a click on a side card move it; it turns by itself until the pointer rests on
 * it. Previews stay grey until hovered.
 */
export function Templates() {
  const { t } = useTranslation()
  const router = useRouter()
  const [items, setItems] = useState<ShowItem[] | null>(null)
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const stage = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    templatesApi.showcase()
      .then((res) => {
        if (cancelled) return
        const data = Array.isArray(res.data) ? res.data : []
        const mapped: ShowItem[] = data
          .filter((r: { title?: string }) => !!r?.title)
          .map((r: { id: number; title: string; variant?: string; accent?: string; thumbnail?: string | null }) => ({
            id: r.id,
            title: r.title,
            variant: isVariant(r.variant) ? r.variant : 'headline',
            accent: '#FF6B2C',
            thumbnail: r.thumbnail ?? null,
          }))
        if (mapped.length) setItems(mapped)
      })
      .catch(() => { /* keep fallback */ })
    return () => { cancelled = true }
  }, [])

  // Fallback list (translated) used while loading or if the API fails / is empty.
  const fallback: ShowItem[] = FALLBACK.map((c, i) => ({ id: `fb-${i}`, title: t(c.name), variant: c.variant, accent: '#FF6B2C', thumbnail: null }))
  const list = items ?? fallback
  const n = list.length
  const go = (d: number) => setActive((a) => (a + d + n) % n)

  // Offset of card i from the front one, the short way round.
  const offset = (i: number) => {
    let o = i - active
    if (o > n / 2) o -= n
    if (o < -n / 2) o += n
    return o
  }

  useIsoLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const cards = gsap.utils.toArray<HTMLElement>('[data-tpl]', el)
    const reduce = prefersReducedMotion()
    cards.forEach((c, i) => {
      gsap.set(c, { zIndex: 50 - Math.abs(offset(i)) })
      gsap.to(c, { ...place(offset(i)), duration: reduce ? 0 : 0.9, ease: 'expo.out', overwrite: 'auto' })
    })
  }, [active, n])

  useEffect(() => {
    if (paused || prefersReducedMotion()) return
    const id = setInterval(() => go(1), 3600)
    return () => clearInterval(id)
  }, [paused, n])

  return (
    <section id="templates" className="section scroll-mt-24 relative overflow-hidden">
      <div className="landing-shell relative z-10">
        <div className="mb-10 md:mb-14 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <SplitWords className="display-2 max-w-xl" style={{ color: 'var(--text-primary)' }} parts={[t('lp_tpl_title')]} />
          <p className="lead max-w-sm">{t('lp_tpl_sub')}</p>
        </div>
      </div>

      <div
        ref={stage}
        dir="ltr"
        className="relative mx-auto"
        style={{ height: 'clamp(260px, 30vw, 400px)', perspective: 1400, maxWidth: 1400 }}
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1) }}
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label={t('lp_tpl_title')}
      >
        {list.map((item, i) => {
          const thumb = resolveThumb(item.thumbnail)
          const front = i === active
          return (
            <figure
              key={item.id}
              data-tpl
              className="tpl-card group absolute top-0 m-0 cursor-pointer"
              style={{ left: '50%', width: 'clamp(240px, 34vw, 500px)', transformStyle: 'preserve-3d' }}
              onClick={() => (front ? router.push('/login') : setActive(i))}
              aria-hidden={!front}
            >
              <div className="overflow-hidden" style={{ aspectRatio: '16 / 10', borderRadius: 10, border: '1px solid var(--panel-border)', background: 'var(--bg-1)', boxShadow: '0 24px 60px rgba(0,0,0,0.35)' }}>
                {thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumb} alt={item.title} className="tpl-gray h-full w-full object-cover" loading="lazy" />
                ) : (
                  <div className="tpl-gray h-full w-full"><Poster title={item.title} variant={item.variant} /></div>
                )}
              </div>
              <figcaption className="mt-3 flex items-center justify-between gap-3 px-1 text-[13px] font-semibold" style={{ color: 'var(--text-primary)', opacity: front ? 1 : 0, transition: 'opacity .4s' }}>
                <span className="truncate" dir="auto">{item.title}</span>
                <span className="inline-flex items-center gap-1.5 text-[12px]" style={{ color: 'var(--accent)' }}>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" /> {t('lp_tpl_preview')}
                </span>
              </figcaption>
            </figure>
          )
        })}
      </div>

      <div className="mt-8 flex justify-center gap-2" dir="ltr">
        {[{ d: -1, label: t('lp_tpl_prev'), Icon: ChevronLeft }, { d: 1, label: t('lp_tpl_next'), Icon: ChevronRight }].map(({ d, label, Icon }) => (
          <button
            key={d}
            type="button"
            aria-label={label}
            onClick={() => go(d)}
            className="grid h-10 w-10 place-items-center transition-colors"
            style={{ borderRadius: 4, background: 'var(--panel-bg)', border: '1px solid var(--panel-border)', color: 'var(--text-primary)' }}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  )
}
