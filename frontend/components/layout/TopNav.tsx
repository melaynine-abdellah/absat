'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect, useMemo, useId, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Layers, FolderOpen, Mic2, Home, Clapperboard, ImageIcon,
  Languages, Video, AudioLines, Mic, Radio, Scissors, LogOut, Settings,
  X, Check, Eye, EyeOff, Menu, Search, ChevronDown,
} from 'lucide-react'
import { Logo } from '@/components/Logo'
import { clearAuth, getUser, getTokens, saveAuth, AuthUser } from '@/lib/auth'
import { authApi } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { useTranslation, DictKey } from '@/lib/i18n'
import { ModeToggle } from '@/components/ModeToggle'
import { CommandPalette, CommandTarget } from './CommandPalette'

type IconType = React.ComponentType<{ className?: string; style?: React.CSSProperties }>
interface NavItem { href: string; labelKey: DictKey; icon: IconType; roles: string[] }
/** A top-level pill: either a direct link or a group that opens a menu. */
interface NavEntry { id: string; labelKey: DictKey; href?: string; icon: IconType; roles: string[]; items?: NavItem[] }

const ALL = ['editor', 'designer', 'admin']

const NAV: NavEntry[] = [
  { id: 'home',     labelKey: 'navg_home',       href: '/workspace',       icon: Home,            roles: ALL },
  { id: 'dash',     labelKey: 'nav_dashboard',   href: '/admin-dashboard', icon: LayoutDashboard, roles: ['admin'] },
  { id: 'projects', labelKey: 'nav_projects',    href: '/projects',        icon: FolderOpen,      roles: ['editor', 'designer'] },
  { id: 'studios',  labelKey: 'navg_studios',    icon: Clapperboard,       roles: ['editor', 'designer'], items: [
    { href: '/video-editor', labelKey: 'nav_studio_video', icon: Clapperboard, roles: ['editor', 'designer'] },
    { href: '/editor',       labelKey: 'nav_studio_photo', icon: ImageIcon,    roles: ['editor', 'designer'] },
  ] },
  { id: 'video',    labelKey: 'navg_video',      icon: Video,              roles: ['editor'], items: [
    { href: '/video',   labelKey: 'nav_video',   icon: Video,      roles: ['editor'] },
    { href: '/shorts',  labelKey: 'nav_shorts',  icon: Scissors,   roles: ['editor'] },
    { href: '/dubbing', labelKey: 'nav_dubbing', icon: AudioLines, roles: ['editor'] },
  ] },
  { id: 'audio',    labelKey: 'navg_audio',      icon: Mic2,               roles: ['editor'], items: [
    { href: '/transcription',  labelKey: 'nav_transcription', icon: Mic2,      roles: ['editor'] },
    { href: '/translation',    labelKey: 'nav_translation',   icon: Languages, roles: ['editor'] },
    { href: '/voice-clone',    labelKey: 'nav_voice_clone',   icon: Mic,       roles: ['editor'] },
    { href: '/live-translate', labelKey: 'nav_live',          icon: Radio,     roles: ['editor'] },
  ] },
  { id: 'tmpl',     labelKey: 'nav_tmpl_mgmt',   href: '/admin-templates', icon: Layers,          roles: ['admin'] },
]

/**
 * Noir shell header: logo, a floating pill navigation (groups open a menu),
 * then search (⌘K), theme, language and the account chip. Replaces the old
 * vertical side rail. On small screens the pills fold into a drawer.
 */
export function TopNav() {
  const pathname = usePathname()
  const router   = useRouter()
  const { t, lang, setLang } = useTranslation()
  const modalTitleId = useId()
  const rtl = lang === 'ar'

  const [user,         setUser]         = useState<ReturnType<typeof getUser>>(null)
  const [openGroup,    setOpenGroup]    = useState<string | null>(null)
  const [drawerOpen,   setDrawerOpen]   = useState(false)
  const [accountOpen,  setAccountOpen]  = useState(false)
  const [cmdOpen,      setCmdOpen]      = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsName, setSettingsName] = useState('')
  const [settingsPw,   setSettingsPw]   = useState('')
  const [showPw,       setShowPw]       = useState(false)
  const [saving,       setSaving]       = useState(false)
  const navRef = useRef<HTMLDivElement>(null)

  useEffect(() => { setUser(getUser()) }, [])
  useEffect(() => { setDrawerOpen(false); setOpenGroup(null); setAccountOpen(false) }, [pathname])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setCmdOpen((v) => !v) }
      if (e.key === 'Escape') { setOpenGroup(null); setAccountOpen(false); setDrawerOpen(false) }
    }
    function onDown(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) { setOpenGroup(null); setAccountOpen(false) }
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown) }
  }, [])

  const role = user?.role ?? 'editor'

  const entries = useMemo(
    () => NAV
      .filter((e) => e.roles.includes(role))
      .map((e) => ({ ...e, items: e.items?.filter((it) => it.roles.includes(role)) }))
      .filter((e) => e.href || (e.items && e.items.length > 0)),
    [role],
  )

  const cmdTargets: CommandTarget[] = useMemo(
    () => entries.flatMap((e) => e.items
      ? e.items.map((it) => ({ href: it.href, label: t(it.labelKey), hint: t(e.labelKey), icon: it.icon }))
      : [{ href: e.href!, label: t(e.labelKey), hint: 'Absat', icon: e.icon }]),
    [entries, t],
  )

  const isActive = useCallback((href: string) => pathname === href || pathname.startsWith(href + '/'), [pathname])
  const entryActive = useCallback((e: NavEntry) => e.href ? isActive(e.href) : !!e.items?.some((it) => isActive(it.href)), [isActive])

  function go(href: string) { setOpenGroup(null); setDrawerOpen(false); router.push(href) }

  function openSettings() {
    setAccountOpen(false)
    setSettingsName(user?.full_name ?? '')
    setSettingsPw('')
    setShowPw(false)
    setSettingsOpen(true)
  }

  async function handleSaveSettings() {
    if (!user) return
    setSaving(true)
    try {
      const payload: Record<string, unknown> = { full_name: settingsName }
      if (settingsPw) payload.password = settingsPw
      const res = await authApi.updateMe(payload)
      const updated: AuthUser = { ...user, full_name: res.data.full_name ?? settingsName }
      const tokens = getTokens()
      if (tokens) saveAuth(tokens, updated)
      setUser(updated)
    } catch { /* silent */ } finally {
      setSaving(false)
      setSettingsOpen(false)
    }
  }

  async function handleLogout() {
    try { await authApi.logout() } catch { /* silent */ }
    clearAuth()
    router.push('/login')
  }

  const initials = user?.full_name?.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase() ?? 'U'
  const handle = user?.email ? '@' + user.email.split('@')[0] : ''

  return (
    <>
      <header ref={navRef} className="noir-topnav" aria-label="Primary">
        {/* Mobile menu */}
        <button onClick={() => setDrawerOpen(true)} aria-label={t('rail_menu')} className="noir-round lg:hidden">
          <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>

        <button onClick={() => go('/workspace')} aria-label="Absat — accueil" className="flex items-center shrink-0">
          <Logo height={34} priority />
        </button>

        {/* Pill navigation (desktop) */}
        <nav aria-label="Main" className="noir-pillbar hidden lg:flex">
          {entries.map((e) => {
            const active = entryActive(e)
            if (e.href) {
              return (
                <button key={e.id} onClick={() => go(e.href!)} aria-current={active ? 'page' : undefined}
                  className={`noir-pill ${active ? 'is-active' : ''}`}>
                  {t(e.labelKey)}
                </button>
              )
            }
            const open = openGroup === e.id
            return (
              <div key={e.id} className="relative">
                <button onClick={() => setOpenGroup(open ? null : e.id)} aria-expanded={open} aria-haspopup="menu"
                  className={`noir-pill ${active ? 'is-active' : ''}`}>
                  {t(e.labelKey)}
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform var(--t-fast)' }} aria-hidden="true" />
                </button>
                <AnimatePresence>
                  {open && (
                    <motion.div role="menu"
                      initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      transition={{ duration: 0.16 }}
                      className="noir-menu" style={{ insetInlineStart: 0 }}>
                      {e.items!.map((it) => {
                        const Icon = it.icon
                        return (
                          <button key={it.href} role="menuitem" onClick={() => go(it.href)}
                            className={`noir-menu-item ${isActive(it.href) ? 'is-active' : ''}`}>
                            <span className="noir-menu-icon"><Icon className="h-4 w-4" aria-hidden="true" /></span>
                            {t(it.labelKey)}
                          </button>
                        )
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </nav>

        <span className="flex-1" />

        <button onClick={() => setCmdOpen(true)} aria-label={t('cmd_placeholder')} className="noir-round">
          <Search className="h-[17px] w-[17px]" aria-hidden="true" />
        </button>
        <ModeToggle className="noir-round-toggle" />
        <div role="group" aria-label="Language selection" className="noir-lang hidden sm:flex">
          {(['fr', 'ar'] as const).map((l) => (
            <button key={l} onClick={() => setLang(l)} aria-label={l === 'fr' ? 'Français' : 'العربية'} aria-pressed={lang === l}
              className={lang === l ? 'is-active' : ''}>
              {l === 'fr' ? 'FR' : 'ع'}
            </button>
          ))}
        </div>

        {/* Account chip */}
        <div className="relative">
          <button onClick={() => setAccountOpen((v) => !v)} aria-expanded={accountOpen} aria-haspopup="menu"
            aria-label={`${t('account')} — ${user?.full_name ?? ''}`} className="noir-account">
            <span className="noir-avatar" aria-hidden="true">{initials}</span>
            <span className="hidden md:block text-start leading-tight">
              <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>{handle}</span>
              <span className="block text-[14px]">{user?.full_name ?? t('account')}</span>
            </span>
            <ChevronDown className="h-4 w-4 hidden md:block" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
          </button>
          <AnimatePresence>
            {accountOpen && (
              <motion.div role="menu"
                initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }}
                className="noir-menu" style={{ insetInlineEnd: 0, minWidth: 220 }}>
                <div className="px-3 pt-2 pb-3" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <p className="text-[14px]" style={{ color: 'var(--text-primary)' }}>{user?.full_name}</p>
                  <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>{user?.email}</p>
                  <span className="noir-tag mt-2">{role}</span>
                </div>
                <button role="menuitem" onClick={openSettings} className="noir-menu-item">
                  <span className="noir-menu-icon"><Settings className="h-4 w-4" aria-hidden="true" /></span>{t('settings')}
                </button>
                <button role="menuitem" onClick={handleLogout} className="noir-menu-item">
                  <span className="noir-menu-icon"><LogOut className="h-4 w-4" style={{ transform: rtl ? 'scaleX(-1)' : undefined }} aria-hidden="true" /></span>{t('sign_out')}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* ── Mobile drawer ─────────────────────────────────────────────────── */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)} className="fixed inset-0 z-[95]"
              style={{ background: 'var(--overlay-bg)', backdropFilter: 'blur(6px)' }} aria-hidden="true" />
            <motion.aside
              initial={{ x: rtl ? '100%' : '-100%' }} animate={{ x: 0 }} exit={{ x: rtl ? '100%' : '-100%' }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-y-3 z-[100] w-[290px] noir-panel flex flex-col p-4 gap-1 overflow-y-auto"
              style={{ insetInlineStart: 12, background: 'var(--popover)' }} aria-label="Menu">
              <div className="flex items-center justify-between mb-3">
                <Logo height={30} />
                <button onClick={() => setDrawerOpen(false)} aria-label="Fermer" className="noir-round"><X className="h-4 w-4" aria-hidden="true" /></button>
              </div>
              {entries.map((e) => (
                <div key={e.id} className="flex flex-col gap-1">
                  {e.href ? (
                    <button onClick={() => go(e.href!)} className={`noir-menu-item ${isActive(e.href) ? 'is-active' : ''}`}>
                      <span className="noir-menu-icon"><e.icon className="h-4 w-4" aria-hidden="true" /></span>{t(e.labelKey)}
                    </button>
                  ) : (
                    <>
                      <p className="px-3 pt-3 pb-1 text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t(e.labelKey)}</p>
                      {e.items!.map((it) => (
                        <button key={it.href} onClick={() => go(it.href)} className={`noir-menu-item ${isActive(it.href) ? 'is-active' : ''}`}>
                          <span className="noir-menu-icon"><it.icon className="h-4 w-4" aria-hidden="true" /></span>{t(it.labelKey)}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              ))}
              <div className="mt-auto pt-4 flex items-center gap-2">
                <div role="group" aria-label="Language selection" className="noir-lang flex">
                  {(['fr', 'ar'] as const).map((l) => (
                    <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l} className={lang === l ? 'is-active' : ''}>{l === 'fr' ? 'FR' : 'ع'}</button>
                  ))}
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} targets={cmdTargets} />

      {/* ── Settings modal ───────────────────────────────────────────────── */}
      <AnimatePresence>
        {settingsOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[130] flex items-center justify-center p-4"
            style={{ background: 'var(--overlay-bg)', backdropFilter: 'blur(8px)' }}
            onClick={() => setSettingsOpen(false)}
          >
            <motion.div
              role="dialog" aria-modal="true" aria-labelledby={modalTitleId}
              initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }}
              className="w-full max-w-md rounded-[28px] overflow-hidden"
              style={{ background: 'var(--popover)', border: '1px solid var(--border-default)', boxShadow: 'var(--shadow-xl)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-6 py-5">
                <h2 id={modalTitleId} className="text-[18px]" style={{ color: 'var(--text-primary)' }}>{t('settings')}</h2>
                <button onClick={() => setSettingsOpen(false)} aria-label="Close settings" className="noir-round"><X className="h-4 w-4" aria-hidden="true" /></button>
              </div>
              <div className="px-6 pb-2 space-y-5">
                <div className="flex items-center gap-4">
                  <span className="noir-avatar" style={{ width: 48, height: 48, fontSize: 16 }} aria-hidden="true">{initials}</span>
                  <div>
                    <p className="text-sm" style={{ color: 'var(--text-primary)' }}>{user?.full_name}</p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{user?.email}</p>
                    <span className="noir-tag mt-1.5">{role}</span>
                  </div>
                </div>
                <div>
                  <label htmlFor="settings-name" className="block text-xs mb-2" style={{ color: 'var(--text-secondary)' }}>{t('disp_name')}</label>
                  <input id="settings-name" value={settingsName} onChange={(e) => setSettingsName(e.target.value)} className="input-base w-full" placeholder={t('name_ph')} autoComplete="name" />
                </div>
                <div>
                  <label htmlFor="settings-pw" className="block text-xs mb-2" style={{ color: 'var(--text-secondary)' }}>
                    {t('new_pw')} <span style={{ color: 'var(--text-muted)' }}>{t('keep_pw')}</span>
                  </label>
                  <div className="relative">
                    <input id="settings-pw" type={showPw ? 'text' : 'password'} value={settingsPw} onChange={(e) => setSettingsPw(e.target.value)} className="input-base w-full pe-11" placeholder={t('pw_ph')} autoComplete="new-password" />
                    <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'} className="absolute end-3 top-1/2 -translate-y-1/2 icon-btn rounded-md" style={{ minWidth: 28, minHeight: 28 }}>
                      {showPw ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex gap-3 p-6">
                <Button variant="ghost" className="flex-1" onClick={() => setSettingsOpen(false)}>{t('cancel')}</Button>
                <Button variant="accent" className="flex-1" loading={saving} disabled={!settingsName.trim()} onClick={handleSaveSettings}>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> {t('save')}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
