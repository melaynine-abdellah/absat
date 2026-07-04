'use client'

import { useMemo } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts'
import { motion } from 'framer-motion'
import { useTranslation } from '@/lib/i18n'

interface ActivityBarChartProps {
  data:  Array<{ date: string; count: number }>
  title: string
}

const tooltipStyle = {
  backgroundColor: 'var(--popover)',
  border: '1px solid var(--border-default)',
  borderRadius: '10px',
  color: 'var(--text-primary)',
  fontSize: '12px',
  fontFamily: 'var(--font-alakhbar)',
  boxShadow: 'var(--shadow-md)',
}

export function ActivityBarChart({ data, title }: ActivityBarChartProps) {
  const { t } = useTranslation()

  const { peakIndex, total } = useMemo(() => {
    let peak = 0, sum = 0
    data.forEach((d, i) => {
      sum += d.count
      if (d.count > data[peak].count) peak = i
    })
    return { peakIndex: data.length ? peak : -1, total: sum }
  }, [data])

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
      className="h-full flex flex-col"
    >
      <div className="flex items-start justify-between mb-1">
        <div>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">{title}</h3>
          <p className="text-2xl font-black text-[var(--text-primary)] tabular-nums mt-1">
            {total.toLocaleString()}
            <span className="text-xs font-medium text-[var(--text-muted)] ms-2">{t('adm_ov_total_actions')}</span>
          </p>
        </div>
      </div>

      <div className="flex-1 min-h-0 mt-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 6, left: -22, bottom: 0 }} barCategoryGap="22%">
            <defs>
              <linearGradient id="barPeak" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent-hover)" />
                <stop offset="100%" stopColor="var(--accent)" />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="date"
              tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={12}
            />
            <YAxis
              tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              width={40}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              cursor={{ fill: 'var(--accent-dim)', radius: 6 }}
              labelStyle={{ color: 'var(--text-muted)', marginBottom: 4 }}
              formatter={(value: number) => [value, t('adm_ov_cashflow')]}
            />
            <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={28}>
              {data.map((_, i) => (
                <Cell key={i} fill={i === peakIndex ? 'url(#barPeak)' : 'var(--bg-4)'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </motion.div>
  )
}
