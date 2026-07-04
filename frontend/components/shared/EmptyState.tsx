'use client'

import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'

interface EmptyStateProps {
  icon:        React.ReactNode
  title:       string
  description: string
  action?:     { label: string; onClick: () => void }
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
      className="flex flex-col items-center justify-center py-20 px-8 text-center"
    >
      {/* Icon bubble */}
      <div
        className="w-[72px] h-[72px] rounded-[20px] flex items-center justify-center mb-5"
        style={{ background: 'var(--gradient-soft), var(--bg-2)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-soft)' }}
      >
        <div className="text-[var(--accent)]">{icon}</div>
      </div>

      <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">{title}</h3>
      <p className="text-sm text-[var(--text-muted)] max-w-sm leading-relaxed mb-6">
        {description}
      </p>

      {action && (
        <Button variant="accent" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </motion.div>
  )
}
