'use client'

import * as React from 'react'
import { ThemeProvider as NextThemesProvider } from 'next-themes'

/**
 * App-wide theme provider. Adds `class="light"` / `class="dark"` to <html>,
 * persists the choice to localStorage (`mpp_theme`), and defaults to the OS
 * preference. next-themes injects a synchronous pre-paint script, so there is
 * no flash of the wrong theme on load (requires suppressHydrationWarning on
 * <html>, set in app/layout.tsx).
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      storageKey="mpp_theme"
    >
      {children}
    </NextThemesProvider>
  )
}