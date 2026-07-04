'use client'

import dynamic from 'next/dynamic'

/**
 * Brand-tuned Aurora backdrop (reactbits, WebGL via ogl). Loaded client-only so
 * it never runs during SSR/prerender. Transparent canvas — reads as a soft brand
 * aurora in light mode and a glow in dark mode.
 */
const Aurora = dynamic(() => import('@/components/Aurora'), { ssr: false })

export function AnimatedGradient({ className = '' }: { className?: string }) {
  return (
    <div className={className}>
      <Aurora colorStops={['#156D9E', '#3FB1DE', '#5FC2EE']} amplitude={1.1} blend={0.6} speed={0.6} />
    </div>
  )
}
