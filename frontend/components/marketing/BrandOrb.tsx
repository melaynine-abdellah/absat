'use client'

import dynamic from 'next/dynamic'

/**
 * Glowing brand orb (WebGL via ogl), client-only. Transparent canvas — only the
 * orb shape shows, tinted toward brand blue. Decorative; pointer-events handled
 * by the parent wrapper.
 */
const Orb = dynamic(() => import('@/components/Orb'), { ssr: false })

export function BrandOrb({ className = '' }: { className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <Orb hue={0} hoverIntensity={1} rotateOnHover backgroundColor="#0A2F42" />
    </div>
  )
}
