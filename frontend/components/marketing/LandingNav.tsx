'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Logo } from '@/components/Logo'
import { ModeToggle } from '@/components/ModeToggle'
import { Button } from '@/components/ui/button'
import { useTranslation, DictKey } from '@/lib/i18n'
import { getUser } from '@/lib/auth'

const NAV: Array<{ id: string; key: DictKey }> = [
  { id: 'features',     key: 'lp_nav_features' },
  { id: 'tools',        key: 'lp_nav_tools' },
  { id: 'how',          key: 'lp_nav_how' },
  { id: 'testimonials', key: 'lp_nav_testimonials' },
]

export function LandingNav() {
  const { t, lang, setLang } = useTranslation()
  const router = useRouter()
  const [scrolled, setScrolled] = useState(false)
  const [role, setRole] = useState<string | null>(null)

  useEffect(() => { setRole(getUser()?.role ?? null) }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const appHref = role === 'admin' ? '/admin-dashboard' : '/workspace'

  return (
    <header
      className="sticky top-0 z-50"
      style={{
        background: scrolled ? 'var(--glass-bg)' : 'transparent',
        backdropFilter: scrolled ? 'blur(16px) saturate(180%)' : undefined,
        WebkitBackdropFilter: scrolled ? 'blur(16px) saturate(180%)' : undefined,
        borderBottom: `1px solid ${scrolled ? 'var(--border-subtle)' : 'transparent'}`,
        transition: 'background var(--t-normal) var(--ease), border-color var(--t-normal) var(--ease)',
      }}
    >
      <div className="landing-shell flex items-center justify-between" style={{ height: 72 }}>
        <Link href="/" aria-label="EBSAT — home" className="flex items-center shrink-0">
          <Logo height={30} priority />
        </Link>

        <nav className="hidden md:flex items-center gap-1" aria-label="Page sections">
          {NAV.map((n) => (
            <a
              key={n.id}
              href={`#${n.id}`}
              className="px-3.5 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{ color: 'var(--text-secondary)' }}
              onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.background = 'var(--bg-3)' }}
              onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.background = 'transparent' }}
            >
              {t(n.key)}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ModeToggle />
          <div
            role="group"
            aria-label="Language selection"
            className="hidden sm:flex items-center rounded-full overflow-hidden"
            style={{ border: '1px solid var(--border-default)', background: 'var(--bg-3)' }}
          >
            {(['fr', 'ar'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                aria-label={l === 'fr' ? 'Français' : 'العربية'}
                aria-pressed={lang === l}
                className="px-3 text-xs font-semibold transition-colors"
                style={{
                  minHeight: 40,
                  color: lang === l ? 'var(--accent)' : 'var(--text-secondary)',
                  background: lang === l ? 'var(--accent-dim)' : 'transparent',
                }}
              >
                {l === 'fr' ? 'FR' : 'ع'}
              </button>
            ))}
          </div>

          {role ? (
            <Button variant="gradient" shape="pill" onClick={() => router.push(appHref)}>
              {t('lp_open_app')}
            </Button>
          ) : (
            <>
              <Button variant="ghost" shape="pill" className="hidden sm:inline-flex" onClick={() => router.push('/login')}>
                {t('lp_signin')}
              </Button>
              <Button variant="gradient" shape="pill" onClick={() => router.push('/login')}>
                {t('lp_get_started')}
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
