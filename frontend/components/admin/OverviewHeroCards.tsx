'use client'

import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Users, Library, FolderKanban, ArrowRight, TrendingUp, TrendingDown } from 'lucide-react'
import { useTranslation, type DictKey } from '@/lib/i18n'

interface HeroCard {
  key:      string
  icon:     React.ComponentType<{ className?: string }>
  titleKey: DictKey
  subKey:   DictKey
  value:    number
  trend:    number
  tone:     'brand' | 'glass'
}

function useCountUp(target: number, duration = 1000) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!ref.current) return
    const current = Number(ref.current.textContent?.replace(/,/g, '') ?? 0) || 0
    const change = target - current
    const start = performance.now()
    let frame = 0
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const ease = 1 - Math.pow(1 - progress, 3)
      if (ref.current) ref.current.textContent = Math.round(current + change * ease).toLocaleString()
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])
  return ref
}

function Card({ card, index }: { card: HeroCard; index: number }) {
  const { t } = useTranslation()
  const countRef = useCountUp(card.value, 900)
  const Icon = card.icon
  // Noir: no filled cards; the lead card is marked by an accent top edge instead.
  const isBrand = false
  const lead = card.tone === 'brand'
  const TrendIcon = card.trend >= 0 ? TrendingUp : TrendingDown

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: index * 0.07, ease: [0.4, 0, 0.2, 1] }}
      className="group relative overflow-hidden rounded-2xl p-5 flex flex-col"
      style={
        isBrand
          ? { background: 'var(--gradient-brand)', boxShadow: 'var(--shadow-accent)' }
          : { background: 'var(--bg-2)', border: '1px solid var(--border-default)', borderTop: lead ? '2px solid var(--accent)' : undefined }
      }
    >
      {isBrand && (
        <div className="hero-mesh opacity-40 mix-blend-soft-light" aria-hidden="true" />
      )}

      <div className="relative z-10 flex items-start justify-between">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            isBrand ? 'bg-white/20 text-white ring-1 ring-white/30' : 'bg-[var(--accent-dim)] text-[var(--accent)]'
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <span
          className={`flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-md ${
            isBrand
              ? 'bg-white/20 text-white'
              : card.trend >= 0
                ? 'text-[var(--text-primary)] bg-[rgba(var(--fg-rgb),0.07)]'
                : 'text-red-400 bg-red-500/10'
          }`}
        >
          <TrendIcon className="h-3 w-3" />
          {Math.abs(card.trend)}%
        </span>
      </div>

      <div className="relative z-10 mt-4">
        <p className={`text-sm font-bold ${isBrand ? 'text-white' : 'text-[var(--text-primary)]'}`}>
          {t(card.titleKey)}
        </p>
        <p className={`text-xs mt-0.5 ${isBrand ? 'text-white/70' : 'text-[var(--text-muted)]'}`}>
          {t(card.subKey)}
        </p>
      </div>

      <p
        className={`relative z-10 mt-3 text-3xl font-black tabular-nums tracking-tight ${
          isBrand ? 'text-white' : 'text-[var(--text-primary)]'
        }`}
      >
        <span ref={countRef}>0</span>
      </p>

      <button
        type="button"
        className={`relative z-10 mt-4 flex items-center justify-between text-xs font-medium rounded-lg px-3 py-2 transition-colors ${
          isBrand
            ? 'bg-white/15 text-white hover:bg-white/25'
            : 'bg-[var(--bg-3)] text-[var(--text-secondary)] hover:bg-[var(--bg-4)] hover:text-[var(--text-primary)]'
        }`}
      >
        {t('adm_ov_see_details')}
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
      </button>
    </motion.div>
  )
}

interface OverviewHeroCardsProps {
  totalUsers:     number
  totalTemplates: number
  totalAssets:    number
  totalProjects:  number
}

export function OverviewHeroCards({
  totalUsers, totalTemplates, totalAssets, totalProjects,
}: OverviewHeroCardsProps) {
  const cards: HeroCard[] = [
    { key: 'users',    icon: Users,        titleKey: 'adm_ov_users_card',    subKey: 'adm_ov_users_sub',    value: totalUsers,                 trend: 12, tone: 'brand' },
    { key: 'content',  icon: Library,      titleKey: 'adm_ov_content_card',  subKey: 'adm_ov_content_sub',  value: totalTemplates + totalAssets, trend: 18, tone: 'glass' },
    { key: 'projects', icon: FolderKanban, titleKey: 'adm_ov_projects_card', subKey: 'adm_ov_projects_sub', value: totalProjects,              trend: -3, tone: 'glass' },
  ]
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {cards.map((card, i) => <Card key={card.key} card={card} index={i} />)}
    </div>
  )
}
