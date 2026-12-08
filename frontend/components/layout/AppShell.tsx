'use client'

import { TopNav } from './TopNav'
import { AIEditorialAssistant } from '@/components/editorial/AIEditorialAssistant'

interface AppShellProps {
  children: React.ReactNode
  /** Full-bleed tools (studios) drop the page padding. */
  bleed?: boolean
}

/**
 * Noir shell: a deep green-black gradient with two soft light beams, a top
 * pill navigation, then the page column. The page scrolls inside the column so
 * the navigation stays in place.
 */
export function AppShell({ children, bleed = false }: AppShellProps) {
  return (
    <div className="noir-app">
      <div className="noir-beams" aria-hidden="true" />
      <div className="relative z-10 flex flex-col min-w-0" style={{ height: '100dvh' }}>
        <div className="px-3 sm:px-6 pt-3 sm:pt-5 shrink-0">
          <TopNav />
        </div>
        <div className={`rail-offset flex-1 min-h-0 flex flex-col ${bleed ? '' : ''}`}>
          {children}
        </div>
      </div>
      <AIEditorialAssistant />
    </div>
  )
}
