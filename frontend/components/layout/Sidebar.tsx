'use client'

import { SideRail } from './SideRail'

/**
 * Compatibility shim. The old horizontal top nav has been replaced by the
 * unified vertical SideRail (2026 redesign). Kept so existing imports keep
 * working — render this, and add `.rail-offset` to the page wrapper.
 */
export function Sidebar() {
  return <SideRail />
}
