'use client'

// From reactbits.dev (Animations/StarBorder) — adapted to the platform's theme tokens.
// The animated star color defaults to the brand accent, and the inner surface uses
// the unified light/dark CSS vars instead of the upstream hard-coded dark gradient.
import React from 'react'

type StarBorderProps<T extends React.ElementType> = React.ComponentPropsWithoutRef<T> & {
  as?: T
  className?: string
  innerClassName?: string
  innerStyle?: React.CSSProperties
  children?: React.ReactNode
  color?: string
  speed?: React.CSSProperties['animationDuration']
  thickness?: number
}

export default function StarBorder<T extends React.ElementType = 'button'>({
  as,
  className = '',
  innerClassName = '',
  innerStyle,
  color = 'var(--accent)',
  speed = '6s',
  thickness = 1,
  children,
  ...rest
}: StarBorderProps<T>) {
  const Component = (as || 'button') as React.ElementType
  const restProps = rest as Record<string, unknown> & { style?: React.CSSProperties }

  return (
    <Component
      className={`relative inline-block overflow-hidden rounded-full ${className}`}
      {...restProps}
      style={{ padding: `${thickness}px 0`, ...restProps.style }}
    >
      <div
        className="absolute w-[300%] h-[50%] opacity-70 bottom-[-11px] right-[-250%] rounded-full animate-star-movement-bottom z-0"
        style={{ background: `radial-gradient(circle, ${color}, transparent 10%)`, animationDuration: speed }}
      />
      <div
        className="absolute w-[300%] h-[50%] opacity-70 top-[-10px] left-[-250%] rounded-full animate-star-movement-top z-0"
        style={{ background: `radial-gradient(circle, ${color}, transparent 10%)`, animationDuration: speed }}
      />
      <div
        className={`relative z-[1] flex h-[46px] items-center justify-center gap-2 rounded-full px-7 text-[15px] font-semibold ${innerClassName}`}
        style={{
          background: 'var(--bg-1)',
          border: '1px solid var(--border-default)',
          color: 'var(--text-primary)',
          ...innerStyle,
        }}
      >
        {children}
      </div>
    </Component>
  )
}
