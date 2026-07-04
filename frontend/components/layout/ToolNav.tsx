'use client'

import { SideRail } from './SideRail'

/**
 * Compatibility shim. The old horizontal top nav has been replaced by the
 * unified vertical SideRail (2026 redesign). Pages that still import ToolNav
 * keep working — they render the rail and add `.rail-offset` to their wrapper
 * so content clears it.
 */
export default function ToolNav() {
  return <SideRail />
}
