'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { useTranslation, type DictKey } from '@/lib/i18n'

type FootLink = { label: DictKey; href: string }

const COLUMNS: Array<{ title: DictKey; links: FootLink[] }> = [
  {
    title: 'lp_foot_product',
    links: [
      { label: 'lp_nav_features', href: '#features' },
      { label: 'lp_nav_how',      href: '#how' },
      { label: 'lp_tpl_eyebrow',  href: '#templates' },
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

/** The time in Nouakchott, updated every minute. */
function useClock() {
  const [now, setNow] = useState<string>('')
  useEffect(() => {
    const fmt = () => new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nouakchott' }).format(new Date())
    setNow(fmt())
    const id = setInterval(() => setNow(fmt()), 30_000)
    return () => clearInterval(id)
  }, [])
  return now
}

/**
 * Footer: a news line and the local time on top, then the brand with a call to action, the link
 * columns and the language switch, the Absat mark large and faint at the bottom, and the legal line.
 */
export function LandingFooter() {
  const { t, lang, setLang } = useTranslation()
  const router = useRouter()
  const clock = useClock()
  const year = new Date().getFullYear()

  return (
    <footer className="relative overflow-hidden" style={{ background: 'var(--bg-1)', borderTop: '1px solid var(--panel-border)' }}>
      <div className="landing-shell relative z-10">
        {/* News line + clock */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-6 text-[13px]" style={{ borderBottom: '1px solid var(--panel-border)', color: 'var(--text-secondary)' }}>
          <span className="inline-flex items-center gap-2.5">
            <span aria-hidden="true" className="h-3 w-3" style={{ background: 'var(--accent)', borderRadius: 2 }} />
            {t('lp_foot_new')} :
            <span style={{ color: 'var(--text-primary)' }}>{t('lp_foot_new_item')}</span>
          </span>
          <span className="noir-mono tabular-nums" suppressHydrationWarning>
            {t('lp_foot_clock')} {clock}
          </span>
        </div>

        <div className="grid gap-12 pt-14 pb-10 md:grid-cols-[1.3fr_1fr_1fr_0.8fr]">
          <div className="max-w-sm">
            <Logo height={34} />
            <p className="mt-5 text-[14px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t('lp_foot_tagline')}</p>
            <p className="mt-8 text-[18px] font-semibold" style={{ color: 'var(--text-primary)' }}>{t('lp_foot_cta')}</p>
            <button
              type="button"
              onClick={() => router.push('/login')}
              className="mt-4 inline-flex h-11 items-center gap-2 px-5 text-[14px] font-semibold"
              style={{ background: 'var(--accent-solid)', color: 'var(--on-accent)', borderRadius: 4 }}
            >
              {t('lp_get_started')}
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={t(col.title)}>
              <h3 className="mb-5 text-[13px]" style={{ color: 'var(--text-muted)' }}>{t(col.title)}</h3>
              <ul className="space-y-3">
                {col.links.map((l, idx) => (
                  <li key={`${l.label}-${idx}`}>
                    <Link href={l.href} className="foot-link text-[14px]">{t(l.label)}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div>
            <h3 className="mb-5 text-[13px]" style={{ color: 'var(--text-muted)' }}>{t('lp_foot_lang')}</h3>
            <ul className="space-y-3">
              {(['fr', 'ar'] as const).map((l) => (
                <li key={l}>
                  <button
                    type="button"
                    onClick={() => setLang(l)}
                    aria-pressed={lang === l}
                    className="foot-link inline-flex items-center gap-2 text-[14px]"
                    style={lang === l ? { color: 'var(--accent)' } : undefined}
                  >
                    {l === 'fr' ? 'Français' : 'العربية'}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* The mark, large and faint */}
        <div aria-hidden="true" className="pointer-events-none select-none" style={{ opacity: 0.07, marginBottom: '-2.5%' }}>
          <Logo height={260} className="!max-w-full" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-6 text-[13px]" style={{ borderTop: '1px solid var(--panel-border)', color: 'var(--text-muted)' }}>
          <span>© {year} EBSAT. {t('lp_foot_rights')}</span>
          <span className="inline-flex gap-5">
            <Link href="/login" className="foot-link">{t('lp_signin')}</Link>
            <a href="#features" className="foot-link">{t('lp_nav_features')}</a>
          </span>
        </div>
      </div>
    </footer>
  )
}
