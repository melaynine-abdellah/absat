'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Zap, Clock3 } from 'lucide-react'
import { getUser } from '@/lib/auth'
import { useTranslation } from '@/lib/i18n'

interface ActivityEntry {
  created_at: string
}

interface DashboardHeroProps {
  activity: ActivityEntry[]
}

function getGreetingKey(hour: number) {
  if (hour < 12) return 'adm_greet_morning' as const
  if (hour < 18) return 'adm_greet_afternoon' as const
  return 'adm_greet_evening' as const
}

export function DashboardHero({ activity }: DashboardHeroProps) {
  const { t, lang } = useTranslation()
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])

  const user = typeof window !== 'undefined' ? getUser() : null
  const locale = lang === 'ar' ? 'ar' : 'fr-FR'

  const todayCount = now
    ? activity.filter((item) => {
        const d = new Date(item.created_at)
        return d.toDateString() === now.toDateString()
      }).length
    : 0

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
      className="feature-card relative overflow-hidden rounded-2xl"
    >
      <div className="hero-mesh opacity-50" />
      <div className="relative z-10 flex items-center justify-between flex-wrap gap-4 px-6 py-5">
        <div>
          <h2 className="text-2xl font-black text-[var(--text-primary)] tracking-tight">
            {t(getGreetingKey(now?.getHours() ?? 9))}{user?.full_name ? `, ${user.full_name}` : ''}
          </h2>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {t('adm_hero_subtitle')}
            {now && (
              <>
                {' · '}
                {now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-full border border-[var(--accent)]/25 bg-[var(--accent-dim)] px-3.5 py-2">
            <Zap className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span className="text-sm font-bold text-[var(--accent)] tabular-nums">{todayCount}</span>
            <span className="text-xs text-[var(--accent)]/80 font-medium">{t('adm_today_actions')}</span>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-3)] px-3.5 py-2">
            <Clock3 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            <span className="text-sm font-bold text-[var(--text-primary)] tabular-nums">
              {now ? now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) : '--:--'}
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
