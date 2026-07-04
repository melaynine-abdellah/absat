'use client'

import Link from 'next/link'
import { Logo } from '@/components/Logo'
import { useTranslation, DictKey } from '@/lib/i18n'

type FootLink = { label: DictKey; href: string }

const COLUMNS: Array<{ title: DictKey; links: FootLink[] }> = [
  {
    title: 'lp_foot_product',
    links: [
      { label: 'lp_nav_features', href: '#features' },
      { label: 'lp_nav_tools',    href: '#tools' },
      { label: 'lp_nav_how',      href: '#how' },
    ],
  },
  {
    title: 'lp_foot_resources',
    links: [
      { label: 'lp_nav_testimonials', href: '#testimonials' },
      { label: 'lp_signin',           href: '/login' },
      { label: 'lp_get_started',      href: '/login' },
    ],
  },
]

export function LandingFooter() {
  const { t, lang, setLang } = useTranslation()
  const year = new Date().getFullYear()

  return (
    <footer style={{ borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-1)' }}>
      <div className="landing-shell" style={{ paddingBlock: 'clamp(48px, 6vw, 72px)' }}>
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_auto]">
          {/* Brand */}
          <div className="max-w-xs">
            <Logo height={30} />
            <p className="mt-4 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t('lp_foot_tagline')}
            </p>
          </div>

          {/* Link columns */}
          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={t(col.title)}>
              <h3 className="text-xs font-bold uppercase tracking-wider mb-4" style={{ color: 'var(--text-muted)' }}>
                {t(col.title)}
              </h3>
              <ul className="space-y-2.5">
                {col.links.map((l, idx) => (
                  <li key={`${l.label}-${idx}`}>
                    <Link
                      href={l.href}
                      className="text-sm transition-colors"
                      style={{ color: 'var(--text-secondary)' }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--accent)' }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-secondary)' }}
                    >
                      {t(l.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          {/* Language */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider mb-4" style={{ color: 'var(--text-muted)' }}>
              {t('lp_foot_company')}
            </h3>
            <div
              role="group"
              aria-label="Language selection"
              className="inline-flex items-center rounded-full overflow-hidden"
              style={{ border: '1px solid var(--border-default)', background: 'var(--bg-3)' }}
            >
              {(['fr', 'ar'] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  aria-label={l === 'fr' ? 'Français' : 'العربية'}
                  aria-pressed={lang === l}
                  className="px-3.5 text-xs font-semibold transition-colors"
                  style={{
                    minHeight: 38,
                    color: lang === l ? 'var(--accent)' : 'var(--text-secondary)',
                    background: lang === l ? 'var(--accent-dim)' : 'transparent',
                  }}
                >
                  {l === 'fr' ? 'FR' : 'ع'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="hairline my-8" />

        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          © {year} EBSAT. {t('lp_foot_rights')}
        </p>
      </div>
    </footer>
  )
}
