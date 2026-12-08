'use client'

import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import { motion } from 'framer-motion'

interface LineChartProps {
  data:   Array<{ date: string; count: number }>
  title:  string
}

interface DonutChartProps {
  data:   Array<{ name: string; value: number }>
  title:  string
}

const GOLD     = '#156D9E'
const BLUE     = 'var(--text-secondary)'
const PURPLE   = 'var(--text-muted)'
const EMERALD  = 'var(--text-primary)'
const DONUT_COLORS = [GOLD, BLUE, PURPLE, EMERALD]

const tooltipStyle = {
  backgroundColor: 'var(--popover)',
  border: '1px solid var(--border-default)',
  borderRadius: '10px',
  color: 'var(--text-primary)',
  fontSize: '13px',
  fontFamily: 'var(--font-alakhbar)',
}

export function ActivityLineChart({ data, title }: LineChartProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
      className="h-full flex flex-col"
    >
      <h3 className="text-sm font-bold text-[var(--text-primary)] mb-4">{title}</h3>
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <XAxis
              dataKey="date"
              tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
              axisLine={{ stroke: 'var(--border-subtle)' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={{ color: GOLD }}
              cursor={{ stroke: 'var(--border-active)', strokeWidth: 1, strokeDasharray: '4 2' }}
            />
            <Line
              type="monotone"
              dataKey="count"
              stroke={GOLD}
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5, fill: GOLD, strokeWidth: 0 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </motion.div>
  )
}

const RADIAN = Math.PI / 180
function renderLabel({ cx, cy, midAngle, innerRadius, outerRadius, percent }: {
  cx: number; cy: number; midAngle: number
  innerRadius: number; outerRadius: number; percent: number
}) {
  const r  = innerRadius + (outerRadius - innerRadius) * 0.5
  const x  = cx + r * Math.cos(-midAngle * RADIAN)
  const y  = cy + r * Math.sin(-midAngle * RADIAN)
  if (percent < 0.07) return null
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight="bold">
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  )
}

export function RoleDonutChart({ data, title }: DonutChartProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="h-full flex flex-col"
    >
      <h3 className="text-sm font-bold text-[var(--text-primary)] mb-4">{title}</h3>
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="45%"
              innerRadius="50%"
              outerRadius="75%"
              dataKey="value"
              labelLine={false}
              label={renderLabel}
            >
              {data.map((_, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={DONUT_COLORS[index % DONUT_COLORS.length]}
                  stroke="transparent"
                />
              ))}
            </Pie>
            <Legend
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: '12px', color: 'var(--text-secondary)', paddingTop: 12 }}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={{ color: 'var(--text-primary)' }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </motion.div>
  )
}
