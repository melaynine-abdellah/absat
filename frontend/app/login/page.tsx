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
    <div className="noir-app min-h-dvh flex flex-col">
      <div className="noir-beams" aria-hidden="true" />

      {/* Top row */}
      <header className="relative z-10 flex items-center gap-3 px-5 sm:px-10 pt-6">
        <Logo height={30} priority />
        <span className="flex-1" />
        <ModeToggle className="noir-round-toggle" />
        <div role="group" aria-label="Language selection" className="noir-lang flex">
          {(['fr', 'ar'] as const).map((l) => (
            <button key={l} onClick={() => setLang(l)} aria-label={l === 'fr' ? 'Français' : 'العربية'} aria-pressed={lang === l}
              className={lang === l ? 'is-active' : ''}>
              {l === 'fr' ? 'FR' : 'ع'}
            </button>
          ))}
        </div>
      </header>

      <main className="relative z-10 flex-1 grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,400px)] gap-10 lg:gap-16 items-center px-5 sm:px-10 lg:px-16 py-10 max-w-[1400px] w-full mx-auto">
        {/* ── Editorial side ── */}
        <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
          className="hidden lg:flex flex-col gap-10" aria-hidden="true">
          <div>
            <span className="noir-tag mb-6">{t('lp_hero_badge')}</span>
            <h1 className="noir-display text-[48px] xl:text-[56px] mt-4">
              {t('auth_line1')}<br />
              <span className="noir-serif">{t('auth_accent')}</span> {t('auth_line2')}
            </h1>
            <p className="mt-6 max-w-md text-[15px] leading-relaxed text-[var(--text-secondary)]">{t('auth_desc')}</p>
          </div>

          {/* Three template cards — the middle one lit, as in the reference */}
          <div className="flex items-end gap-4">
            {[
              { ar: 'عاجل', title: 'الحكومة تعلن خطة جديدة', bg: 'linear-gradient(160deg,#2B2F2D,#111514)', lit: false },
              { ar: 'تصريح', title: '«سنواصل الإصلاح حتى النهاية»', bg: 'linear-gradient(160deg,#2A3532,#0E1513)', lit: true },
              { ar: 'ضيف', title: 'اسم الضيف — صفته', bg: 'linear-gradient(160deg,#252B29,#0F1312)', lit: false },
            ].map((c, i) => (
              <motion.div key={i} variants={featureVariants} initial="hidden" animate="visible" transition={{ delay: 0.2 + i * 0.1 }}
                className="flex-1 rounded-[22px] p-4 flex flex-col gap-3"
                style={{
                  background: 'var(--panel-bg)', border: '1px solid var(--panel-border)',
                  boxShadow: c.lit ? '0 30px 70px -34px rgba(255,107,44,.45)' : undefined,
                  transform: c.lit ? 'translateY(-14px)' : undefined,
                }}>
                <div className="h-[120px] rounded-[12px] p-3.5 flex flex-col justify-end items-start gap-2" dir="rtl"
                  style={{ background: c.bg, fontFamily: 'Alakhbar, var(--font-ui)', color: '#fff' }}>
                  <span className="rounded-md px-2.5 py-0.5 text-[12px] font-bold" style={{ background: c.lit ? 'var(--accent-solid)' : '#EEF3F1', color: '#0B1210' }}>{c.ar}</span>
                  <span className="text-[15px] font-bold leading-snug">{c.title}</span>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {FEATURES.slice(i, i + 2).map(({ key }) => (
                    <span key={key} className="noir-tag">{t(key)}</span>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* ── Form card ── */}
        <motion.section initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}
          className="noir-panel w-full max-w-[400px] mx-auto p-6 sm:p-8">
          <h2 className="noir-display text-[30px]">{t('auth_welcome')}</h2>
          <p className="text-[14px] mt-2 mb-8 text-[var(--text-muted)]">{t('auth_subtitle')}</p>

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
              <Button type="submit" variant="accent" size="lg" className="w-full" loading={isSubmitting}>
                {t('auth_sign_in')}
                {!isSubmitting && <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />}
              </Button>
            </form>
            {/* Demo credentials hint */}
            <div
              className="mt-6 p-4 rounded-[18px] noir-inset"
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
                    <span className="font-semibold w-20 inline-block shrink-0" style={{ color: 'var(--text-primary)' }}>{role}</span>
                    <span className="truncate">{email}</span>
                    <ArrowRight className="h-3 w-3 ms-auto opacity-0 group-hover:opacity-60 transition-opacity rtl:-scale-x-100" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
        </motion.section>
      </main>

      <footer className="relative z-10 px-5 sm:px-10 pb-6 flex justify-between text-[11px] tracking-[.14em] uppercase text-[var(--text-muted)]">
        <span>{t('auth_tagline')}</span><span>Absat</span>
      </footer>
    </div>
  )
}
