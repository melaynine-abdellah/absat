'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect, useMemo, useId, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Layers, FolderOpen, Mic2, Home, PenTool, Clapperboard,
  Languages, Video, AudioLines, Mic, Radio, Scissors, LogOut, Settings,
  X, Check, Eye, EyeOff, Menu, PanelLeftClose, PanelLeftOpen, Search, Command,
} from 'lucide-react'
import { Logo } from '@/components/Logo'
import { clearAuth, getUser, getTokens, saveAuth, AuthUser } from '@/lib/auth'
import { authApi } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { useTranslation, DictKey } from '@/lib/i18n'
import { ModeToggle } from '@/components/ModeToggle'
import { CommandPalette, CommandTarget } from './CommandPalette'

type IconType = React.ComponentType<{ className?: string; style?: React.CSSProperties }>
interface RailItem { href: string; labelKey: DictKey; icon: IconType; roles: string[] }
interface RailSection { id: string; labelKey: DictKey; items: RailItem[] }

const SECTIONS: RailSection[] = [
  { id: 'overview', labelKey: 'rail_overview', items: [
    { href: '/workspace',       labelKey: 'navg_home',     icon: Home,            roles: ['editor', 'designer', 'admin'] },
    { href: '/projects',        labelKey: 'nav_projects',  icon: FolderOpen,      roles: ['editor', 'designer'] },
    { href: '/admin-dashboard', labelKey: 'nav_dashboard', icon: LayoutDashboard, roles: ['admin'] },
    { href: '/admin-templates', labelKey: 'nav_tmpl_mgmt', icon: Layers,          roles: ['admin'] },
  ] },
  { id: 'video', labelKey: 'navg_video', items: [
    { href: '/video-editor', labelKey: 'nav_video_editor', icon: Clapperboard, roles: ['editor', 'designer'] },
    { href: '/video',        labelKey: 'nav_video',        icon: Video,        roles: ['editor'] },
    { href: '/shorts',       labelKey: 'nav_shorts',       icon: Scissors,     roles: ['editor'] },
    { href: '/dubbing',      labelKey: 'nav_dubbing',      icon: AudioLines,   roles: ['editor'] },
  ] },
  { id: 'audio', labelKey: 'navg_audio', items: [
    { href: '/transcription',  labelKey: 'nav_transcription', icon: Mic2,      roles: ['editor'] },
    { href: '/translation',    labelKey: 'nav_translation',   icon: Languages, roles: ['editor'] },
    { href: '/voice-clone',    labelKey: 'nav_voice_clone',   icon: Mic,       roles: ['editor'] },
    { href: '/live-translate', labelKey: 'nav_live',          icon: Radio,     roles: ['editor'] },
  ] },
  { id: 'image', labelKey: 'navg_image', items: [
    { href: '/editor', labelKey: 'nav_editor', icon: PenTool, roles: ['editor', 'designer'] },
  ] },
]

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false)
  useEffect(() => {
    const mql = window.matchMedia(query)
    const onChange = () => setMatches(mql.matches)
    onChange()
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [query])
  return matches
}

export function SideRail() {
  const pathname = usePathname()
  const router   = useRouter()
  const { t, lang, setLang } = useTranslation()
  const modalTitleId = useId()
  const isMobile = useMediaQuery('(max-width: 767px)')
  const rtl = lang === 'ar'

  const [user,         setUser]         = useState<ReturnType<typeof getUser>>(null)
  const [collapsed,    setCollapsed]    = useState(false)
  const [mobileOpen,   setMobileOpen]   = useState(false)
  const [cmdOpen,      setCmdOpen]      = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsName, setSettingsName] = useState('')
  const [settingsPw,   setSettingsPw]   = useState('')
  const [showPw,       setShowPw]       = useState(false)
  const [saving,       setSaving]       = useState(false)

  useEffect(() => { setUser(getUser()) }, [])

  /* Restore collapsed preference */
  useEffect(() => {
    try {
      const v = localStorage.getItem('mpp_rail')
      if (v === 'collapsed') setCollapsed(true)
    } catch { /* ignore */ }
  }, [])

  /* Publish the live rail width so every .rail-offset column tracks it */
  useEffect(() => {
    const w = collapsed ? 'var(--rail-collapsed)' : 'var(--rail-expanded)'
    document.documentElement.style.setProperty('--rail-w', w)
  }, [collapsed])

  /* Close the mobile drawer whenever the route changes */
  useEffect(() => { setMobileOpen(false) }, [pathname])

  /* ⌘K / Ctrl-K opens the palette anywhere */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((v) => !v)
      }
      if (e.key === 'Escape') {
        if (mobileOpen) setMobileOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  const role = user?.role ?? 'editor'

  const visibleSections = useMemo(
    () => SECTIONS
      .map((s) => ({ ...s, items: s.items.filter((it) => it.roles.includes(role)) }))
      .filter((s) => s.items.length > 0),
    [role],
  )

  const cmdTargets: CommandTarget[] = useMemo(
    () => visibleSections.flatMap((s) =>
      s.items.map((it) => ({ href: it.href, label: t(it.labelKey), hint: t(s.labelKey), icon: it.icon })),
    ),
    [visibleSections, t],
  )

  const isActive = useCallback(
    (href: string) => pathname === href || pathname.startsWith(href + '/'),
    [pathname],
  )

  function toggleCollapse() {
    setCollapsed((v) => {
      const next = !v
      try { localStorage.setItem('mpp_rail', next ? 'collapsed' : 'expanded') } catch { /* ignore */ }
      return next
    })
  }

  function go(href: string) { setMobileOpen(false); router.push(href) }

  function openSettings() {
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
  const showLabels = !collapsed || isMobile

  // On mobile the rail is a full-width drawer; on desktop it follows collapse state.
  const railWidth = (collapsed && !isMobile) ? 76 : 264
  const offscreen = isMobile && !mobileOpen
  const railTransform = offscreen
    ? (rtl ? 'translateX(100%)' : 'translateX(-100%)')
    : 'translateX(0)'

  return (
    <>
      {/* ── Mobile open button ───────────────────────────────────────────── */}
      <button
        onClick={() => setMobileOpen(true)}
        aria-label={t('rail_menu')}
        className="md:hidden fixed top-3 z-[90] inline-flex items-center justify-center rounded-xl"
        style={{
          insetInlineStart: 12,
          width: 44, height: 44,
          background: 'var(--glass-bg)',
          border: '1px solid var(--border-default)',
          color: 'var(--text-primary)',
          backdropFilter: 'blur(12px)',
          boxShadow: 'var(--shadow-md)',
        }}
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* ── Mobile backdrop ──────────────────────────────────────────────── */}
      <AnimatePresence>
        {isMobile && mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-[95] md:hidden"
            style={{ background: 'var(--overlay-bg)', backdropFilter: 'blur(4px)' }}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* ── The rail ─────────────────────────────────────────────────────── */}
      <aside
        aria-label="Primary"
        className="fixed inset-y-0 z-[100] flex flex-col"
        style={{
          insetInlineStart: 0,
          width: railWidth,
          transform: railTransform,
          background: 'var(--sidebar)',
          borderInlineEnd: '1px solid var(--border-default)',
          boxShadow: offscreen ? 'none' : (isMobile ? 'var(--shadow-xl)' : 'none'),
          transition: 'width var(--t-normal) var(--ease-out), transform var(--t-normal) var(--ease-out)',
        }}
      >
        {/* Brand + collapse */}
        <div
          className="flex items-center shrink-0"
          style={{ height: 'var(--topbar-height)', paddingInline: showLabels ? 18 : 0, justifyContent: showLabels ? 'space-between' : 'center' }}
        >
          {showLabels ? (
            <button onClick={() => go('/')} aria-label="EBSAT — home" className="flex items-center">
              <Logo height={32} priority />
            </button>
          ) : (
            <button onClick={() => go('/')} aria-label="EBSAT — home" className="grid place-items-center w-10 h-10 rounded-xl"
              style={{ background: 'var(--accent-dim)' }}>
              <Logo height={22} priority />
            </button>
          )}

          {showLabels && !isMobile && (
            <button onClick={toggleCollapse} aria-label={t('rail_collapse')} className="icon-btn rounded-lg" style={{ minWidth: 34, minHeight: 34 }}>
              <PanelLeftClose className="h-[18px] w-[18px]" style={{ transform: rtl ? 'scaleX(-1)' : undefined }} aria-hidden="true" />
            </button>
          )}
          {isMobile && (
            <button onClick={() => setMobileOpen(false)} aria-label="Close menu" className="icon-btn rounded-lg" style={{ minWidth: 34, minHeight: 34 }}>
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Command palette trigger */}
        <div className="px-3 pb-1 pt-1">
          <button
            onClick={() => setCmdOpen(true)}
            aria-label={t('cmd_placeholder')}
            className="flex w-full items-center gap-2.5 rounded-xl transition-colors"
            style={{
              height: 44,
              paddingInline: showLabels ? 12 : 0,
              justifyContent: showLabels ? 'flex-start' : 'center',
              background: 'var(--bg-3)',
              border: '1px solid var(--border-default)',
              color: 'var(--text-muted)',
            }}
          >
            <Search className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
            {showLabels && (
              <>
                <span className="text-[13px] flex-1 text-start truncate">{t('search')}</span>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold rounded px-1.5 py-0.5"
                  style={{ border: '1px solid var(--border-default)' }}>
                  <Command className="h-2.5 w-2.5" />K
                </span>
              </>
            )}
          </button>
        </div>

        {/* Nav */}
        <nav aria-label="Main" className="flex-1 min-h-0 overflow-y-auto scroll-thin px-3 py-2">
          {visibleSections.map((section, si) => (
            <div key={section.id} className={si > 0 ? 'mt-4' : ''}>
              {showLabels ? (
                <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  {t(section.labelKey)}
                </p>
              ) : si > 0 ? (
                <div className="mx-auto my-2.5 h-px w-7" style={{ background: 'var(--border-subtle)' }} aria-hidden="true" />
              ) : null}

              <ul className="flex flex-col gap-1" role="list">
                {section.items.map((it) => {
                  const Icon = it.icon
                  const active = isActive(it.href)
                  return (
                    <li key={it.href}>
                      <button
                        onClick={() => go(it.href)}
                        aria-current={active ? 'page' : undefined}
                        title={!showLabels ? t(it.labelKey) : undefined}
                        className={`rail-link w-full ${active ? 'active' : ''}`}
                        style={{ justifyContent: showLabels ? 'flex-start' : 'center', paddingInline: showLabels ? 14 : 0 }}
                      >
                        <span className="rail-icon"><Icon className="h-[20px] w-[20px]" aria-hidden="true" /></span>
                        {showLabels && <span className="truncate">{t(it.labelKey)}</span>}
                        {!showLabels && <span className="rail-tip">{t(it.labelKey)}</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Bottom cluster */}
        <div className="shrink-0 px-3 pt-2 pb-3" style={{ borderTop: '1px solid var(--border-subtle)' }}>
          {/* Theme + language */}
          <div className={`flex gap-2 mb-2 ${showLabels ? 'flex-row items-center' : 'flex-col items-center'}`}>
            <ModeToggle />
            <div
              role="group" aria-label="Language selection"
              className="flex items-center rounded-full overflow-hidden"
              style={{ border: '1px solid var(--border-default)', background: 'var(--bg-3)' }}
            >
              {(['fr', 'ar'] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  aria-label={l === 'fr' ? 'French' : 'Arabic'}
                  aria-pressed={lang === l}
                  className="text-xs font-semibold transition-all"
                  style={{
                    minHeight: 38, minWidth: 38,
                    color:      lang === l ? 'var(--accent)' : 'var(--text-secondary)',
                    background: lang === l ? 'var(--accent-dim)' : 'transparent',
                  }}
                >
                  {l === 'fr' ? 'FR' : 'ع'}
                </button>
              ))}
            </div>
          </div>

          {/* Expand button (collapsed desktop only) */}
          {collapsed && !isMobile && (
            <button onClick={toggleCollapse} aria-label={t('rail_expand')} title={t('rail_expand')}
              className="rail-link w-full mb-1" style={{ justifyContent: 'center', paddingInline: 0 }}>
              <span className="rail-icon"><PanelLeftOpen className="h-[20px] w-[20px]" style={{ transform: rtl ? 'scaleX(-1)' : undefined }} aria-hidden="true" /></span>
              <span className="rail-tip">{t('rail_expand')}</span>
            </button>
          )}

          {/* Account */}
          <button
            onClick={openSettings}
            aria-label={`${t('account')} — ${user?.full_name ?? ''}`}
            aria-expanded={settingsOpen}
            title={!showLabels ? (user?.full_name ?? t('account')) : undefined}
            className="rail-link w-full"
            style={{ justifyContent: showLabels ? 'flex-start' : 'center', paddingInline: showLabels ? 10 : 0 }}
          >
            <span
              className="grid place-items-center rounded-full text-[12px] font-bold shrink-0"
              aria-hidden="true"
              style={{ width: 30, height: 30, background: 'var(--accent-dim)', color: 'var(--accent)' }}
            >
              {initials}
            </span>
            {showLabels && (
              <span className="flex-1 min-w-0 text-start">
                <span className="block truncate text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>{user?.full_name ?? t('account')}</span>
                <span className="block truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>{role}</span>
              </span>
            )}
            {showLabels && <Settings className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />}
            {!showLabels && <span className="rail-tip">{user?.full_name ?? t('account')}</span>}
          </button>

          {/* Logout */}
          <button
            onClick={handleLogout}
            aria-label={t('sign_out')}
            title={!showLabels ? t('sign_out') : undefined}
            className="rail-link w-full"
            style={{ justifyContent: showLabels ? 'flex-start' : 'center', paddingInline: showLabels ? 14 : 0 }}
          >
            <span className="rail-icon"><LogOut className="h-[19px] w-[19px]" style={{ transform: rtl ? 'scaleX(-1)' : undefined }} aria-hidden="true" /></span>
            {showLabels && <span className="truncate">{t('sign_out')}</span>}
            {!showLabels && <span className="rail-tip">{t('sign_out')}</span>}
          </button>
        </div>
      </aside>

      {/* ── Command palette ──────────────────────────────────────────────── */}
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} targets={cmdTargets} />

      {/* ── Settings modal ───────────────────────────────────────────────── */}
      <AnimatePresence>
        {settingsOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[130] flex items-center justify-center p-4"
            style={{ background: 'var(--overlay-bg)', backdropFilter: 'blur(8px)' }}
            onClick={() => setSettingsOpen(false)}
            aria-hidden="true"
          >
            <motion.div
              role="dialog" aria-modal="true" aria-labelledby={modalTitleId}
              initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }}
              className="w-full max-w-md rounded-3xl overflow-hidden"
              style={{ background: 'var(--popover)', border: '1px solid var(--border-default)', boxShadow: 'var(--shadow-xl)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-6 py-5" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                <h2 id={modalTitleId} className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{t('settings')}</h2>
                <button onClick={() => setSettingsOpen(false)} aria-label="Close settings" className="icon-btn rounded-lg" style={{ minWidth: 32, minHeight: 32 }}>
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full grid place-items-center text-base font-bold shrink-0" aria-hidden="true"
                    style={{ background: 'var(--accent-dim)', color: 'var(--accent)', border: '1px solid var(--accent-glow)' }}>
                    {initials}
                  </div>
                  <div>
                    <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{user?.full_name}</p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{user?.email}</p>
                    <span className="inline-block mt-1.5 text-[11px] px-2 py-0.5 rounded-full" style={{ background: 'var(--accent-dim)', color: 'var(--accent)' }}>{role}</span>
                  </div>
                </div>

                <div>
                  <label htmlFor="settings-name" className="block text-xs uppercase tracking-wider mb-2 font-semibold" style={{ color: 'var(--text-secondary)' }}>{t('disp_name')}</label>
                  <input id="settings-name" value={settingsName} onChange={(e) => setSettingsName(e.target.value)} className="input-base w-full" placeholder={t('name_ph')} autoComplete="name" />
                </div>

                <div>
                  <label htmlFor="settings-pw" className="block text-xs uppercase tracking-wider mb-2 font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {t('new_pw')} <span className="normal-case font-normal">{t('keep_pw')}</span>
                  </label>
                  <div className="relative">
                    <input id="settings-pw" type={showPw ? 'text' : 'password'} value={settingsPw} onChange={(e) => setSettingsPw(e.target.value)} className="input-base w-full pr-11" placeholder={t('pw_ph')} autoComplete="new-password" />
                    <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 icon-btn rounded-md" style={{ minWidth: 28, minHeight: 28 }}>
                      {showPw ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 px-6 pb-6">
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
