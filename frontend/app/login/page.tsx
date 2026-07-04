'use client'

import { useState, useId } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion, AnimatePresence } from 'framer-motion'
import { Eye, EyeOff, AlertCircle, Mail, Layers, ImageIcon, Mic2, Languages, Video, ArrowRight, Check, Sparkles } from 'lucide-react'
import { authApi } from '@/lib/api'
import { saveAuth } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useTranslation } from '@/lib/i18n'
import { Logo } from '@/components/Logo'
import { ModeToggle } from '@/components/ModeToggle'

const schema = z.object({
  email:    z.string().email(),
  password: z.string().min(1),
})
type FormData = z.infer<typeof schema>

const FEATURES: Array<{ icon: React.ComponentType<{ className?: string }>; key: 'auth_feat_1' | 'auth_feat_2' | 'auth_feat_3' | 'auth_feat_4' | 'auth_feat_5' }> = [
  { icon: Layers,    key: 'auth_feat_1' },
  { icon: ImageIcon, key: 'auth_feat_2' },
  { icon: Video,     key: 'auth_feat_3' },
  { icon: Mic2,      key: 'auth_feat_4' },
  { icon: Languages, key: 'auth_feat_5' },
]

const containerVariants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.08, delayChildren: 0.2 } },
}
const featureVariants = {
  hidden:  { opacity: 0, x: -16 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.35, ease: [0.4, 0, 0.2, 1] } },
}

export default function LoginPage() {
  const router = useRouter()
  const { t, lang, setLang } = useTranslation()
  const errorId = useId()

  const [showPwd,        setShowPwd]        = useState(false)
  const [serverErr,      setServerErr]      = useState('')
  const [unverified,     setUnverified]     = useState(false)
  const [resendEmail,    setResendEmail]    = useState('')
  const [resendLoading,  setResendLoading]  = useState(false)
  const [resendSent,     setResendSent]     = useState(false)

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  async function onSubmit(data: FormData) {
    setServerErr('')
    setUnverified(false)
    setResendSent(false)
    try {
      const res = await authApi.login(data.email, data.password)
      const { access, refresh, user } = res.data
      saveAuth({ access, refresh }, user)
      router.push(user.role === 'admin' ? '/admin-dashboard' : '/workspace')
    } catch (err: unknown) {
      const errData = (err as { response?: { data?: { detail?: string; code?: string } } })?.response?.data
      if (errData?.code === 'email_not_verified') {
        setUnverified(true)
        setResendEmail(data.email)
      } else {
        setServerErr(errData?.detail ?? t('auth_invalid'))
      }
    }
  }

  async function handleResend() {
    setResendLoading(true)
    try {
      await authApi.resendVerification(resendEmail)
      setResendSent(true)
    } finally {
      setResendLoading(false)
    }
  }

  return (
    <div className="min-h-dvh flex" style={{ background: 'var(--background)' }}>

      {/* ── BRAND WALL (decorative, lg+) ─────────────────────────────────
          Always a deep brand-blue gradient in both themes, so the EBSAT
          identity reads strongly. Uses the white logo + white text. */}
      <aside
        className="hidden lg:flex flex-col justify-between w-[44%] shrink-0 relative overflow-hidden px-14 py-12"
        style={{ background: 'linear-gradient(155deg, #0a2f42 0%, #0d4361 45%, #11597f 100%)' }}
        aria-hidden="true"
      >
        {/* Ambient light */}
        <div
          className="absolute -top-40 -end-24 w-96 h-96 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(157,211,238,0.18) 0%, transparent 70%)' }}
        />
        <div
          className="absolute -bottom-20 -start-16 w-80 h-80 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.06) 0%, transparent 70%)' }}
        />
        {/* Subtle grid texture */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />

        {/* Logo (white mark, always) */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="relative"
        >
          <img src="/SVG/logo-dark.svg" alt="" width={128} height={72} className="object-contain" />
        </motion.div>

        {/* Headline + features */}
        <div className="relative space-y-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
          >
            <h1 className="text-[3rem] font-black leading-[1.04] tracking-tight mb-5" style={{ color: '#F4FAFF' }}>
              {t('auth_line1')}<br />
              <span style={{ color: '#AED8F0' }}>{t('auth_accent')}</span>{' '}
              {t('auth_line2')}
            </h1>
            <p className="text-sm leading-relaxed max-w-sm" style={{ color: 'rgba(244,250,255,0.78)' }}>
              {t('auth_desc')}
            </p>
          </motion.div>

          <motion.ul className="space-y-3.5" variants={containerVariants} initial="hidden" animate="visible">
            {FEATURES.map(({ icon: Icon, key }) => (
              <motion.li key={key} variants={featureVariants} className="flex items-center gap-3.5">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.18)' }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-sm" style={{ color: 'rgba(244,250,255,0.88)' }}>{t(key)}</span>
              </motion.li>
            ))}
          </motion.ul>
        </div>

        {/* Tagline */}
        <motion.div
          className="relative"
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.6, ease: [0.4, 0, 0.2, 1] }}
          style={{ transformOrigin: 'left' }}
        >
          <div className="h-px w-full" style={{ background: 'linear-gradient(to right, rgba(255,255,255,0.5), transparent)' }} />
          <p className="text-[11px] mt-3 tracking-[0.2em] uppercase" style={{ color: 'rgba(244,250,255,0.55)' }}>
            {t('auth_tagline')}
          </p>
        </motion.div>
      </aside>

      {/* ── FORM PANEL ───────────────────────────────────────────────────── */}
      <motion.main
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="flex-1 flex items-center justify-center px-6 sm:px-10 py-10"
      >
        <div className="w-full max-w-sm">

          {/* Top row: theme + language toggles */}
          <div className="flex items-center justify-between mb-8">
            {/* Mobile logo (theme-aware) */}
            <div className="lg:hidden">
              <Logo height={30} priority />
            </div>
            <div className="flex items-center gap-2 ms-auto">
              <ModeToggle />
              <div
                role="group"
                aria-label="Language selection"
                className="flex items-center rounded-full overflow-hidden"
                style={{ border: '1px solid var(--border-default)', background: 'var(--bg-3)' }}
              >
                {(['fr', 'ar'] as const).map((l) => (
                  <button
                    key={l}
                    onClick={() => setLang(l)}
                    aria-label={l === 'fr' ? 'Français' : 'العربية'}
                    aria-pressed={lang === l}
                    className="px-3.5 py-2 text-xs font-semibold transition-all min-h-[40px]"
                    style={{
                      color:      lang === l ? 'var(--accent)' : 'var(--text-secondary)',
                      background: lang === l ? 'var(--accent-dim)' : 'transparent',
                      borderInlineEnd: l === 'fr' ? '1px solid var(--border-subtle)' : undefined,
                    }}
                  >
                    {l === 'fr' ? 'FR' : 'ع'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
          >
            <span className="eyebrow mb-5">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> {t('lp_hero_badge')}
            </span>
            <h2 className="text-4xl font-black mb-2 tracking-tight" style={{ color: 'var(--text-primary)' }}>
              {t('auth_welcome')}
            </h2>
            <p className="text-sm mb-8" style={{ color: 'var(--text-muted)' }}>{t('auth_subtitle')}</p>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate aria-label="Sign in form">
              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email">{t('auth_email')}</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  autoFocus
                  aria-describedby={errors.email ? `${errorId}-email` : undefined}
                  aria-invalid={!!errors.email}
                  {...register('email')}
                />
                {errors.email && (
                  <p id={`${errorId}-email`} role="alert" className="text-xs flex items-center gap-1.5" style={{ color: 'var(--danger)' }}>
                    <AlertCircle className="h-3 w-3" aria-hidden="true" />
                    {t('auth_valid_email')}
                  </p>
                )}
              </div>

              {/* Password */}
              <div className="space-y-2">
                <Label htmlFor="password">{t('auth_password')}</Label>
                <Input
                  id="password"
                  type={showPwd ? 'text' : 'password'}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  aria-describedby={errors.password ? `${errorId}-password` : undefined}
                  aria-invalid={!!errors.password}
                  rightIcon={
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? 'Hide password' : 'Show password'}
                      className="transition-colors p-1"
                      style={{ color: 'var(--text-muted)' }}
                      tabIndex={-1}
                    >
                      {showPwd ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  }
                  {...register('password')}
                />
                {errors.password && (
                  <p id={`${errorId}-password`} role="alert" className="text-xs flex items-center gap-1.5" style={{ color: 'var(--danger)' }}>
                    <AlertCircle className="h-3 w-3" aria-hidden="true" />
                    {t('auth_pw_required')}
                  </p>
                )}
              </div>

              {/* Server / verification errors — live region */}
              <div aria-live="polite" aria-atomic="true">
                <AnimatePresence mode="wait">
                  {serverErr && (
                    <motion.div
                      key="err"
                      initial={{ opacity: 0, y: -8, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      role="alert"
                      className="flex items-center gap-2.5 text-sm rounded-xl px-4 py-3"
                      style={{
                        color: 'var(--text-primary)',
                        background: 'rgba(239,68,68,0.10)',
                        border: '1px solid rgba(239,68,68,0.28)',
                      }}
                    >
                      <AlertCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--danger)' }} aria-hidden="true" />
                      {serverErr}
                    </motion.div>
                  )}
                  {unverified && (
                    <motion.div
                      key="unverified"
                      initial={{ opacity: 0, y: -8, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      role="alert"
                      className="rounded-xl px-4 py-3 space-y-2"
                      style={{ background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.30)' }}
                    >
                      <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        <Mail className="h-4 w-4 shrink-0" style={{ color: 'var(--warning)' }} aria-hidden="true" />
                        {t('auth_unverified')}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {t('auth_unv_desc', { email: resendEmail })}
                      </p>
                      {resendSent ? (
                        <p className="text-xs flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                          <Check className="h-3.5 w-3.5" style={{ color: 'var(--success)' }} aria-hidden="true" />
                          {t('auth_resend_sent')}
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={handleResend}
                          disabled={resendLoading}
                          className="text-xs underline underline-offset-2 disabled:opacity-50 transition-colors"
                          style={{ color: 'var(--warning)' }}
                        >
                          {resendLoading ? t('auth_sending') : t('auth_resend')}
                        </button>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Submit */}
              <Button type="submit" variant="gradient" size="lg" className="w-full" loading={isSubmitting}>
                {t('auth_sign_in')}
                {!isSubmitting && <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />}
              </Button>
            </form>

            {/* Demo credentials hint */}
            <div
              className="mt-8 p-4 rounded-2xl"
              style={{ background: 'var(--bg-2)', border: '1px solid var(--border-subtle)' }}
              aria-label="Demo accounts"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] mb-3" style={{ color: 'var(--text-muted)' }}>
                {t('auth_demo')}
              </p>
              <div className="space-y-1">
                {[
                  { role: 'Admin',    email: 'admin@mpp.com',            pwd: 'Admin@1234'    },
                  { role: 'Editor',   email: 'med@mpp.com',              pwd: 'Editor@1234'   },
                  { role: 'Designer', email: 'mel.design.rim@gmail.com', pwd: 'Designer@1234' },
                ].map(({ role, email, pwd }) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => {
                      setValue('email', email, { shouldValidate: true })
                      setValue('password', pwd, { shouldValidate: true })
                    }}
                    className="group w-full flex items-center gap-2 text-start text-xs py-1.5 px-2 -mx-2 rounded-lg transition-colors"
                    style={{ color: 'var(--text-muted)' }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-3)' }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
                    aria-label={`Fill demo credentials for ${role}: ${email}`}
                  >
                    <span className="font-semibold w-20 inline-block shrink-0" style={{ color: 'var(--accent)' }}>{role}</span>
                    <span className="truncate">{email}</span>
                    <ArrowRight className="h-3 w-3 ms-auto opacity-0 group-hover:opacity-60 transition-opacity rtl:-scale-x-100" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </motion.main>
    </div>
  )
}
