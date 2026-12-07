'use client'

import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-0)] disabled:pointer-events-none disabled:opacity-40 select-none',
  {
    variants: {
      variant: {
        accent:
          'bg-[var(--accent-solid)] text-[var(--on-accent)] hover:brightness-110 shadow-[0_8px_24px_-10px_var(--accent-glow)] active:translate-y-px',
        pill:
          'bg-[var(--pill-bg)] text-[var(--pill-fg)] hover:opacity-90 active:translate-y-px',
        gradient:
          'btn-gradient',
        default:
          'bg-[var(--panel-bg)] text-[var(--text-primary)] border border-[var(--panel-border)] hover:bg-[var(--bg-3)] hover:border-[var(--border-active)]',
        ghost:
          'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)]',
        outline:
          'border border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--border-active)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)]',
        danger:
          'bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 hover:text-red-300',
        link:
          'text-[var(--accent)] underline-offset-4 hover:underline p-0 h-auto',
      },
      size: {
        sm:        'h-9 px-4 text-xs',      /* 36px — comfortable for secondary actions */
        default:   'h-10 px-4',                           /* 40px */
        lg:        'h-12 px-6 text-[15px]',                 /* 44px — primary CTA meets touch target */
        icon:      'h-10 w-10 p-0',                       /* 40px icon button */
        'icon-sm': 'h-8 w-8 p-0',             /* 32px — small icon, use sparingly */
        xl:        'h-12 px-7 text-base',                 /* 48px — landing / hero CTA */
      },
      shape: {
        default: '',
        pill:    'rounded-full',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
      shape: 'default',
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, shape, asChild = false, loading, children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, shape, className }))}
        ref={ref}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? (
          <>
            <span className="h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
            {children}
          </>
        ) : children}
      </Comp>
    )
  }
)
Button.displayName = 'Button'

export { Button, buttonVariants }
