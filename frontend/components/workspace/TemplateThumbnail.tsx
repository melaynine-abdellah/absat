'use client'

import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'

/* Minimal shape of a saved canvas element (mirrors DesignElement in the editor). */
interface PreviewElement {
  id:            string
  type:          'rect' | 'circle' | 'text' | 'image' | 'line'
  x:             number
  y:             number
  width?:        number
  height?:       number
  radius?:       number
  fill?:         string
  stroke?:       string
  strokeWidth?:  number
  opacity?:      number
  text?:         string
  fontSize?:     number
  fontStyle?:    string
  fontFamily?:   string
  align?:        'left' | 'center' | 'right'
  lineHeight?:   number
  src?:          string
  rotation?:     number
  cornerRadius?: number
  visible?:      boolean
  maskShape?:    'none' | 'circle' | 'rounded'
}

interface TemplateData {
  elements?: unknown[]
  bgColor?:  string
  canvas?:   { width: number; height: number }
}

interface TemplateThumbnailProps {
  data?:     TemplateData | null
  className?: string
}

/**
 * Renders a live, faithful miniature of a saved template directly from its
 * `template_data` — no server-generated image required. Sizing is expressed in
 * container-query units (cqw) so the preview scales to whatever width the card
 * gives it, preserving the original canvas proportions exactly.
 */
export function TemplateThumbnail({ data, className }: TemplateThumbnailProps) {
  const canvas   = data?.canvas
  const elements = data?.elements as PreviewElement[] | undefined

  if (!canvas || !canvas.width || !canvas.height || !elements?.length) return null

  const cw = canvas.width
  const ch = canvas.height

  // value (px on the original canvas) → fraction of container width (cqw)
  const cq = (px: number) => `${(px / cw) * 100}cqw`
  // positional percentages relative to the canvas box
  const pctX = (px: number) => `${(px / cw) * 100}%`
  const pctY = (px: number) => `${(px / ch) * 100}%`

  return (
    <div
      className={cn('absolute inset-0 overflow-hidden', className)}
      style={{ background: data?.bgColor || '#ffffff', containerType: 'inline-size' }}
      aria-hidden="true"
    >
      {elements.map((el) => {
        if (el.visible === false) return null

        const base: CSSProperties = {
          position: 'absolute',
          left: pctX(el.x),
          top:  pctY(el.y),
          opacity: el.opacity ?? 1,
          transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
          transformOrigin: 'top left',
        }
        if (el.width  != null) base.width  = pctX(el.width)
        if (el.height != null) base.height = pctY(el.height)

        switch (el.type) {
          case 'image':
            if (!el.src) return null
            return (
              <img
                key={el.id}
                src={el.src}
                alt=""
                style={{
                  ...base,
                  objectFit: 'cover',
                  borderRadius: el.maskShape === 'circle' ? '50%' : el.cornerRadius ? cq(el.cornerRadius) : undefined,
                }}
              />
            )

          case 'text':
            return (
              <div
                key={el.id}
                dir="auto"
                style={{
                  ...base,
                  color: el.fill || '#000000',
                  fontSize: cq(el.fontSize ?? 24),
                  fontFamily: el.fontFamily,
                  fontStyle: el.fontStyle?.includes('italic') ? 'italic' : undefined,
                  fontWeight: el.fontStyle?.includes('bold') ? 700 : undefined,
                  textAlign: el.align,
                  lineHeight: el.lineHeight ?? 1.2,
                  whiteSpace: 'pre-wrap',
                  overflow: 'hidden',
                  unicodeBidi: 'plaintext',
                }}
              >
                {el.text}
              </div>
            )

          case 'circle': {
            const d = (el.radius ?? 0) * 2
            return (
              <div
                key={el.id}
                style={{
                  ...base,
                  width: cq(d),
                  height: cq(d),
                  background: el.fill || 'transparent',
                  borderRadius: '50%',
                  border: el.strokeWidth ? `${cq(el.strokeWidth)} solid ${el.stroke || 'transparent'}` : undefined,
                }}
              />
            )
          }

          case 'rect':
            return (
              <div
                key={el.id}
                style={{
                  ...base,
                  background: el.fill || 'transparent',
                  borderRadius: el.cornerRadius ? cq(el.cornerRadius) : undefined,
                  border: el.strokeWidth ? `${cq(el.strokeWidth)} solid ${el.stroke || 'transparent'}` : undefined,
                }}
              />
            )

          default:
            return null // lines & unsupported types are skipped in the mini preview
        }
      })}
    </div>
  )
}
