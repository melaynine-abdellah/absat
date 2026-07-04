'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Eye } from 'lucide-react'
import { useTranslation, type DictKey } from '@/lib/i18n'
import { templatesApi } from '@/lib/api'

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

function Card({ item, onPreview, previewLabel }: { item: ShowItem; onPreview: () => void; previewLabel: string }) {
  const thumb = resolveThumb(item.thumbnail)
  return (
    <div className="group shrink-0" style={{ width: 'clamp(168px, 15vw, 204px)' }}>
      <div
        className="relative overflow-hidden rounded-2xl transition-transform duration-200 group-hover:-translate-y-1"
        style={{ aspectRatio: '3 / 4', border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-soft)' }}
        onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${item.accent}80` }}
        onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-subtle)' }}
      >
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt={item.title} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <Preview variant={item.variant} accent={item.accent} />
        )}

        <div className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity duration-200" style={{ background: 'var(--overlay-bg)' }}>
          <button
            onClick={onPreview}
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold"
            style={{ background: 'var(--gradient-brand)', color: '#fff', boxShadow: '0 8px 24px rgba(var(--accent-rgb),0.4)' }}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            {previewLabel}
          </button>
        </div>
      </div>

      <div className="mt-3 text-center text-sm font-semibold truncate px-1" style={{ color: 'var(--text-secondary)' }}>{item.title}</div>
    </div>
  )
}

/** One seamless infinite row. Content is duplicated ×2 so translateX(-50%) loops cleanly. */
function MarqueeRow({ items, reverse, onPreview, previewLabel }: { items: ShowItem[]; reverse?: boolean; onPreview: (i: ShowItem) => void; previewLabel: string }) {
  return (
    <div className={`tpl-track${reverse ? ' tpl-track--reverse' : ''}`}>
      {[0, 1].map((dup) => (
        <div key={dup} className="flex gap-5 pe-5 shrink-0" aria-hidden={dup === 1}>
          {items.map((item) => (
            <Card key={`${dup}-${item.id}`} item={item} onPreview={() => onPreview(item)} previewLabel={previewLabel} />
          ))}
        </div>
      ))}
    </div>
  )
}

export function Templates() {
  const { t } = useTranslation()
  const router = useRouter()
  const [items, setItems] = useState<ShowItem[] | null>(null)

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
            accent: r.accent || '#2D8FC4',
            thumbnail: r.thumbnail ?? null,
          }))
        if (mapped.length) setItems(mapped)
      })
      .catch(() => { /* keep fallback */ })
    return () => { cancelled = true }
  }, [])

  // Fallback list (translated) used while loading or if the API fails / is empty.
  const fallback: ShowItem[] = FALLBACK.map((c, i) => ({ id: `fb-${i}`, title: t(c.name), variant: c.variant, accent: c.accent, thumbnail: null }))
  const list = items ?? fallback

  // Two rows, opposite directions. Second row reversed so they don't mirror.
  const top = list
  const bottom = [...list].reverse()

  const goPreview = () => router.push('/login')

  return (
    <section id="templates" className="section scroll-mt-24 relative overflow-hidden">
      {/* Subtle decorative backdrop — grid, glow & accent dots (behind content) */}
      <div className="tpl-decor" aria-hidden="true">
        <div className="tpl-decor__grid" />
        <div className="tpl-decor__glow" />
        <span className="tpl-decor__dot" style={{ left: '7%', top: '34%' }} />
        <span className="tpl-decor__dot" style={{ right: '9%', top: '30%', animationDelay: '1.4s' }} />
        <span className="tpl-decor__dot" style={{ left: '16%', bottom: '18%', animationDelay: '2.6s' }} />
        <span className="tpl-decor__dot" style={{ right: '18%', bottom: '22%', animationDelay: '0.7s' }} />
      </div>

      <div className="landing-shell relative z-10">
        <div className="max-w-2xl mx-auto text-center mb-12 md:mb-16">
          <span className="eyebrow">{t('lp_tpl_eyebrow')}</span>
          <h2 className="display-2 mt-5" style={{ color: 'var(--text-primary)' }}>{t('lp_tpl_title')}</h2>
          <p className="lead mt-4">{t('lp_tpl_sub')}</p>
        </div>
      </div>

      {/* Two infinite rows scrolling in opposite directions. dir=ltr keeps the
          loop math stable regardless of page language; card text stays RTL. */}
      <div className="tpl-marquee relative z-10 flex flex-col gap-5" dir="ltr">
        <MarqueeRow items={top} onPreview={goPreview} previewLabel={t('lp_tpl_preview')} />
        <MarqueeRow items={bottom} reverse onPreview={goPreview} previewLabel={t('lp_tpl_preview')} />
      </div>
    </section>
  )
}
