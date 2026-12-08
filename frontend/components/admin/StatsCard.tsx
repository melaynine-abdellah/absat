'use client'

import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StatsCardProps {
  icon:    React.ReactNode
  label:   string
  value:   number
  trend?:  number       /* positive = up, negative = down */
  accent?: 'gold' | 'blue' | 'green' | 'purple'
  delay?:  number
}

const ACCENT_STYLES = {
  gold:   { gradient: 'linear-gradient(145deg, var(--accent-hover) 0%, var(--accent) 100%)', shadow: 'rgba(var(--accent-rgb), 0.45)' },
  blue:   { gradient: 'linear-gradient(145deg, var(--text-secondary) 0%, var(--text-secondary) 100%)',                   shadow: 'rgba(var(--fg-rgb), 0.45)'      },
  green:  { gradient: 'linear-gradient(145deg, var(--text-primary) 0%, var(--text-primary) 100%)',                   shadow: 'rgba(var(--fg-rgb), 0.45)'      },
  purple: { gradient: 'linear-gradient(145deg, var(--text-muted) 0%, var(--text-muted) 100%)',                   shadow: 'rgba(var(--fg-rgb), 0.45)'      },
}

const ACCENT_GLOW = {
  gold:   'rgba(var(--accent-rgb), 0.30)',
  blue:   'rgba(var(--fg-rgb), 0.28)',
  green:  'rgba(var(--fg-rgb), 0.28)',
  purple: 'rgba(var(--fg-rgb), 0.28)',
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
      const elapsed = now - start
      const progress = Math.min(elapsed / duration, 1)
      const ease = 1 - Math.pow(1 - progress, 3)
      const value = Math.round(current + change * ease)
      if (ref.current) ref.current.textContent = value.toLocaleString()
      if (progress < 1) frame = requestAnimationFrame(step)
    }

    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  return ref
}

export function StatsCard({
  icon, label, value, trend, accent = 'gold', delay = 0,
}: StatsCardProps) {
  const countRef  = useCountUp(value, 900)
  const styles    = ACCENT_STYLES[accent]
  const TrendIcon = trend === undefined ? Minus : trend > 0 ? TrendingUp : TrendingDown

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.4, 0, 0.2, 1] }}
      className="stats-card group"
    >
      <div
        className="absolute -top-8 -right-8 w-28 h-28 rounded-full blur-3xl pointer-events-none -z-[1] opacity-70 transition-opacity group-hover:opacity-100"
        style={{ background: ACCENT_GLOW[accent] }}
        aria-hidden="true"
      />

      <div className="flex items-start justify-between mb-4">
        <div
          className="relative w-12 h-12 rounded-2xl flex items-center justify-center text-white overflow-hidden ring-1 ring-white/15 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3"
          style={{ background: styles.gradient, boxShadow: `0 8px 20px -4px ${styles.shadow}, inset 0 1px 1px rgba(255,255,255,0.4)` }}
        >
          {/* glossy top highlight */}
          <span className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent pointer-events-none" aria-hidden="true" />
          <div className="relative drop-shadow-sm">{icon}</div>
        </div>

        {trend !== undefined && (
          <div className={cn(
            'flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-md',
            trend > 0  ? 'text-[var(--text-primary)] bg-[rgba(var(--fg-rgb),0.07)]' :
            trend < 0  ? 'text-red-400 bg-red-500/10' :
                         'text-[var(--text-muted)] bg-[var(--bg-4)]'
          )}>
            <TrendIcon className="h-3 w-3" />
            {Math.abs(trend)}%
          </div>
        )}
      </div>

      <div>
        <p className="text-3xl font-black text-[var(--text-primary)] tabular-nums tracking-tight">
          <span ref={countRef}>0</span>
        </p>
        <p className="text-sm text-[var(--text-muted)] mt-1 font-medium">{label}</p>
      </div>
    </motion.div>
  )
}
