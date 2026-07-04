'use client'

import { SideRail } from './SideRail'
import { AIEditorialAssistant } from '@/components/editorial/AIEditorialAssistant'

interface AppShellProps {
  children: React.ReactNode
}

/**
 * New 2026 shell: a fixed vertical side rail (inline-start, RTL-aware) plus a
 * viewport-height content column that clears the rail via .rail-offset. The
 * TopBar stays pinned and <main> scrolls internally — the standard app layout.
 * Backdrop is a refined CSS aurora (no canvas noise) for a calm, premium feel.
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="relative" style={{ background: 'var(--bg-0)' }}>
      {/* Ambient brand aurora + faint tech grid + live HUD beams */}
      <div className="ambient-backdrop" aria-hidden="true" />
      <div className="ambient-grid" aria-hidden="true" />
      <div className="ambient-beams" aria-hidden="true" />

      {/* Fixed side rail */}
      <SideRail />

      {/* Content column — clears the rail, fills the viewport, scrolls internally */}
      <div className="rail-offset relative z-10 flex flex-col min-w-0" style={{ height: '100dvh' }}>
        {children}
      </div>

      {/* AI Editorial Assistant — editor role only */}
      <AIEditorialAssistant />
    </div>
  )
}
