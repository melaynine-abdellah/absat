import * as React from 'react'
import { cn } from '@/lib/utils'

type BadgeVariant = 'gold' | 'blue' | 'green' | 'purple' | 'red' | 'default'

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
}

const variantMap: Record<BadgeVariant, string> = {
  gold:    'badge-gold',
  blue:    'badge-blue',
  green:   'badge-green',
  purple:  'badge-purple',
  red:     'badge-red',
  default: 'badge-gold',
}

function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn('badge', variantMap[variant], className)}
      {...props}
    />
  )
}

export { Badge }
export type { BadgeVariant }
