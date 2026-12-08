'use client'

import { TopNav } from './TopNav'

/**
 * Tool pages that manage their own scrolling render this at the top of their
 * page: the same pill navigation as the AppShell, in the same padded row.
 */
export default function ToolNav() {
  return (
    <div className="relative z-30 px-3 sm:px-6 pt-3 sm:pt-5 mb-6">
      <TopNav />
    </div>
  )
}
