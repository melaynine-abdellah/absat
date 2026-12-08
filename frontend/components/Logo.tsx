import * as React from 'react'

/**
 * Theme-aware EBSAT logo. Renders both brand SVGs and toggles them purely with
 * the `.dark` class that next-themes sets on <html> before paint — so there is
 * no flash and no hydration mismatch (no client-only state involved).
 *
 * - logo-light.svg → blue mark, shown on LIGHT backgrounds
 * - logo-dark.svg  → white mark, shown on DARK backgrounds
 *
 * The brand artwork is a wide wordmark (viewBox 285.31 × 160.09, ratio ≈1.78),
 * so size it by HEIGHT and let width follow the aspect ratio.
 */
const RATIO = 285.31 / 160.09

export function Logo({
  height = 36,
  className = '',
  priority = false,
}: {
  height?: number
  className?: string
  priority?: boolean
}) {
  const width = Math.round(height * RATIO)
  const common = 'object-contain select-none'
  const dims = { width, height }

  return (
    <span
      className={`noir-logo select-none ${className}`}
      style={{ width, height }}
      role="img"
      aria-label="Absat"
    />
  )
}
