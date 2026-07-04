'use client'

import * as React from 'react'
import { useTheme } from 'next-themes'
import { Sun, Moon } from 'lucide-react'

/**
 * Sun/Moon theme toggle. Token-styled so it adapts to both modes. Renders a
 * stable placeholder until mounted to avoid a hydration mismatch (the resolved
 * theme is only known on the client).
 */
export function ModeToggle({ className = '' }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])

  const isDark = resolvedTheme === 'dark'

  // Pre-mount: neutral, non-interactive placeholder of the same size (no flash).
  if (!mounted) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center rounded-full ${className}`}
        style={{
          width: 40,
          height: 40,
          border: '1px solid var(--border-default)',
          background: 'var(--bg-3)',
        }}
      />
    )
  }

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
      className={`inline-flex items-center justify-center rounded-full transition-all min-h-[40px] min-w-[40px] ${className}`}
      style={{
        border: '1px solid var(--border-default)',
        background: 'var(--bg-3)',
        color: 'var(--text-secondary)',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.color = 'var(--accent)'
        e.currentTarget.style.borderColor = 'var(--accent)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.color = 'var(--text-secondary)'
        e.currentTarget.style.borderColor = 'var(--border-default)'
      }}
    >
      {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  )
}
