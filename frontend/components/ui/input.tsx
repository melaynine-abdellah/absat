import * as React from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, leftIcon, rightIcon, ...props }, ref) => {
    if (leftIcon || rightIcon) {
      return (
        <div className="relative flex items-center">
          {leftIcon && (
            <span className="absolute start-4 text-[var(--text-muted)] pointer-events-none">
              {leftIcon}
            </span>
          )}
          <input
            type={type}
            className={cn(
              'input-base',
              leftIcon  && 'ps-11',
              rightIcon && 'pe-11',
              className
            )}
            ref={ref}
            {...props}
          />
          {rightIcon && (
            <span className="absolute end-3 text-[var(--text-muted)]">
              {rightIcon}
            </span>
          )}
        </div>
      )
    }
    return (
      <input
        type={type}
        className={cn('input-base', className)}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = 'Input'

export { Input }
