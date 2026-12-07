'use client'

import { useRef } from 'react'
import { gsap, prefersReducedMotion, useIsoLayoutEffect } from './gsap'

export interface FanCard {
  src: string
  label: string
}

/** Where card `i` of `n` rests in the fan: rotation (deg), horizontal offset (% of its width), drop (px). */
function pose(i: number, n: number, spread: number) {
  const o = i - (n - 1) / 2
  return { rotation: o * 7.5 * spread, xPercent: o * 21 * spread, y: Math.pow(Math.abs(o), 1.5) * 16 * spread }
}

/**
 * The hero's product shots as a hand of cards: they rise stacked and open into a fan, a card
 * under the pointer lifts while its neighbours make room, and the whole fan tips up from a tilt
 * as the page scrolls. Symmetric, so it reads the same in Arabic.
 */
export function CardFan({ cards, onCard }: { cards: FanCard[]; onCard?: (i: number) => void }) {
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)

  useIsoLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const reduce = prefersReducedMotion()
    const items = gsap.utils.toArray<HTMLElement>('[data-card]', el)
    const n = items.length
    const spread = () => (window.innerWidth < 640 ? 0.55 : window.innerWidth < 1024 ? 0.8 : 1)

    const ctx = gsap.context(() => {
      const rest = (i: number) => ({ ...pose(i, n, spread()), scale: 1 })
      items.forEach((card, i) => gsap.set(card, { ...rest(i), zIndex: 10 - Math.abs(i - (n - 1) / 2) * 2, transformOrigin: '50% 135%' }))
      if (reduce) return

      // Entrance: stacked and low, then fanned out from the middle.
      gsap.from(items, {
        rotation: 0, xPercent: 0, y: 140, opacity: 0, scale: 0.9,
        duration: 1.5, ease: 'expo.out', delay: 0.35,
        stagger: { each: 0.08, from: 'center' },
      })

      // Scroll: the fan tips up from a tilt and settles.
      gsap.fromTo(stage.current, { rotateX: 16, scale: 0.94 }, {
        rotateX: 0, scale: 1, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 85%', end: 'center 45%', scrub: 0.6 },
      })

      // Hover: lift the card, part its neighbours.
      const lift = (k: number) => items.forEach((card, i) => {
        const p = rest(i)
        if (i === k) gsap.to(card, { ...p, y: p.y - 46, rotation: p.rotation * 0.4, scale: 1.05, zIndex: 30, duration: 0.6, ease: 'expo.out', overwrite: 'auto' })
        else gsap.to(card, { ...p, xPercent: p.xPercent + Math.sign(i - k) * 9, zIndex: 10 - Math.abs(i - (n - 1) / 2) * 2, duration: 0.6, ease: 'expo.out', overwrite: 'auto' })
      })
      const settle = () => items.forEach((card, i) => gsap.to(card, { ...rest(i), zIndex: 10 - Math.abs(i - (n - 1) / 2) * 2, duration: 0.8, ease: 'elastic.out(1, 0.75)', overwrite: 'auto' }))
      const enters = items.map((card, i) => { const f = () => lift(i); card.addEventListener('pointerenter', f); return () => card.removeEventListener('pointerenter', f) })
      el.addEventListener('pointerleave', settle)
      window.addEventListener('resize', settle)
      return () => { enters.forEach((off) => off()); el.removeEventListener('pointerleave', settle); window.removeEventListener('resize', settle) }
    }, el)
    return () => ctx.revert()
  }, [cards.length])

  return (
    <div ref={root} className="relative mx-auto w-full" style={{ perspective: 1400, height: 'clamp(260px, 42vw, 520px)' }}>
      <div ref={stage} className="absolute inset-0" style={{ transformStyle: 'preserve-3d', transformOrigin: '50% 100%' }}>
        {cards.map((c, i) => (
          <figure
            key={c.src}
            data-card
            className="absolute bottom-0 m-0 cursor-pointer overflow-hidden"
            onClick={() => onCard?.(i)}
            style={{
              ['--w' as string]: 'min(620px, 64vw)',
              width: 'var(--w)',
              left: '50%',
              marginLeft: 'calc(var(--w) / -2)',
              aspectRatio: '1440 / 900',
              borderRadius: 18,
              border: '1px solid var(--panel-border)',
              background: 'var(--bg-1)',
              boxShadow: '0 30px 80px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.03) inset',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.src} alt={c.label} draggable={false} className="block h-full w-full select-none object-cover object-top" />
            <figcaption
              className="absolute bottom-3 start-3 rounded-full px-3 py-1 text-[11px] font-semibold"
              style={{ background: 'rgba(9,13,12,0.72)', color: '#fff', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,0.12)' }}
            >
              {c.label}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}
