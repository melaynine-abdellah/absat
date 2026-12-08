'use client'

import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { CheckCircle, XCircle, Loader2, Mail } from 'lucide-react'
import { authApi } from '@/lib/api'
import { Button } from '@/components/ui/button'

type State = 'loading' | 'success' | 'expired' | 'error'

function VerifyEmailInner() {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const token        = searchParams.get('token') ?? ''

  const [state,   setState]   = useState<State>('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!token) {
      setState('error')
      setMessage('No verification token found in this link.')
      return
    }

    authApi.verifyEmail(token)
      .then(() => setState('success'))
      .catch((err: unknown) => {
        const code   = (err as { response?: { data?: { code?: string; detail?: string } } })?.response?.data?.code
        const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
        if (code === 'token_expired') {
          setState('expired')
        } else {
          setState('error')
        }
        setMessage(detail ?? 'This verification link is invalid.')
      })
  }, [token])

  return (
    <main
      className="min-h-dvh flex items-center justify-center px-6"
      style={{ background: 'var(--bg-1)' }}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-sm text-center"
      >
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-10" aria-hidden="true">
          <div className="w-8 h-8 rounded-xl bg-[var(--accent-dim)] border border-[var(--accent)]/20 flex items-center justify-center">
            <span className="text-[var(--accent)] font-black text-xs">M</span>
          </div>
          <span className="text-[var(--text-primary)] font-black text-sm">MPP Platform</span>
        </div>

        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="rounded-2xl border p-8 space-y-6"
          style={{ background: 'var(--bg-2)', borderColor: 'var(--border-default)' }}
        >
          {state === 'loading' && <LoadingState />}
          {state === 'success' && <SuccessState onContinue={() => router.push('/login')} />}
          {state === 'expired' && <ExpiredState email="" />}
          {state === 'error'   && <ErrorState message={message} />}
        </div>
      </motion.div>
    </main>
  )
}

function LoadingState() {
  return (
    <div className="space-y-4">
      <Loader2 className="h-10 w-10 text-[var(--accent)] mx-auto animate-spin" aria-hidden="true" />
      <p className="text-[var(--text-secondary)] text-sm">Verifying your email…</p>
      <span className="sr-only">Verifying your email address, please wait.</span>
    </div>
  )
}

function SuccessState({ onContinue }: { onContinue: () => void }) {
  useEffect(() => {
    const t = setTimeout(onContinue, 3000)
    return () => clearTimeout(t)
  }, [onContinue])

  return (
    <div className="space-y-4">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.1 }}
        className="flex justify-center"
      >
        <CheckCircle className="h-12 w-12 text-[var(--text-primary)]" />
      </motion.div>
      <div className="space-y-1.5">
        <h2 className="text-xl font-black text-[var(--text-primary)]">Email verified!</h2>
        <p className="text-sm text-[var(--text-muted)]">
          Your account is now active. Redirecting to sign in…
        </p>
      </div>
      <Button variant="accent" className="w-full" onClick={onContinue}>
        Sign In Now
      </Button>
    </div>
  )
}

function ExpiredState({ email }: { email: string }) {
  const [sent,    setSent]    = useState(false)
  const [loading, setLoading] = useState(false)
  const [inputEmail, setInputEmail] = useState(email)

  async function resend() {
    if (!inputEmail) return
    setLoading(true)
    try {
      await authApi.resendVerification(inputEmail)
      setSent(true)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <XCircle className="h-12 w-12 text-[var(--danger)] mx-auto" />
      <div className="space-y-1.5">
        <h2 className="text-xl font-black text-[var(--text-primary)]">Link expired</h2>
        <p className="text-sm text-[var(--text-muted)]">
          This verification link has expired (72-hour limit). Enter your email to get a new one.
        </p>
      </div>
      {sent ? (
        <div className="flex items-center gap-2 text-sm text-[var(--text-primary)] bg-[rgba(var(--fg-rgb),0.07)] border border-[var(--panel-border)] rounded-xl px-4 py-3">
          <Mail className="h-4 w-4 shrink-0" />
          New verification email sent. Check your inbox.
        </div>
      ) : (
        <div className="space-y-3">
          <input
            type="email"
            value={inputEmail}
            onChange={(e) => setInputEmail(e.target.value)}
            placeholder="your@email.com"
            aria-label="Email address for new verification link"
            autoComplete="email"
            className="w-full rounded-xl border px-4 py-2.5 text-sm outline-none focus:border-[var(--accent)] transition-colors min-h-[44px]"
            style={{
              background:   'var(--bg-1)',
              borderColor:  'var(--border-default)',
              color:        'var(--text-primary)',
            }}
          />
          <Button variant="accent" className="w-full" onClick={resend} loading={loading}>
            Resend Verification Email
          </Button>
        </div>
      )}
    </div>
  )
}

function ErrorState({ message }: { message: string }) {
  const router = useRouter()
  return (
    <div className="space-y-4">
      <XCircle className="h-12 w-12 text-[var(--danger)] mx-auto" />
      <div className="space-y-1.5">
        <h2 className="text-xl font-black text-[var(--text-primary)]">Invalid link</h2>
        <p className="text-sm text-[var(--text-muted)]">{message}</p>
      </div>
      <Button variant="ghost" className="w-full" onClick={() => router.push('/login')}>
        Back to Sign In
      </Button>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailInner />
    </Suspense>
  )
}
