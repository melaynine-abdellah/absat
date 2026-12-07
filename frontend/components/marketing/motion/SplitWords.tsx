'use client'

import { useRef, type ElementType, type ReactNode } from 'react'
import { gsap, prefersReducedMotion, useIsoLayoutEffect } from './gsap'

export type WordPart = string | { text: string; className?: string }

/**
 * A heading whose words rise one after another out of a mask. Words are split on spaces only,
 * so Arabic keeps its letter joining. `immediate` plays on load (the hero); otherwise it plays
 * when the heading scrolls into view, once.
 */
export function SplitWords({
  as: Tag = 'h2',
  parts,
  className,
  style,
  immediate = false,
  delay = 0,
}: {
  as?: ElementType
  parts: WordPart[]
  className?: string
  style?: React.CSSProperties
  immediate?: boolean
  delay?: number
}) {
  const ref = useRef<HTMLElement>(null)

  useIsoLayoutEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      const words = el.querySelectorAll<HTMLElement>('[data-word]')
      gsap.from(words, {
        yPercent: 115,
        rotate: 4,
        opacity: 0,
        duration: 0.9,
        ease: 'expo.out',
        stagger: 0.055,
        delay,
        ...(immediate ? {} : { scrollTrigger: { trigger: el, start: 'top 85%', once: true } }),
      })
    }, el)
    return () => ctx.revert()
  }, [immediate, delay, JSON.stringify(parts)])

  const words: ReactNode[] = []
  parts.forEach((part, p) => {
    const text = typeof part === 'string' ? part : part.text
    const cls = typeof part === 'string' ? undefined : part.className
    text.split(/\s+/).filter(Boolean).forEach((word, w) => {
      words.push(
        <span key={`${p}-${w}`} className="inline-block overflow-hidden align-bottom" style={{ paddingBottom: '0.08em', marginBottom: '-0.08em' }}>
          <span data-word className={`inline-block will-change-transform ${cls ?? ''}`}>{word}</span>
        </span>,
        ' ',
      )
    })
  })

  return (
    <Tag ref={ref} className={className} style={style}>
      {words}
    </Tag>
  )
}
