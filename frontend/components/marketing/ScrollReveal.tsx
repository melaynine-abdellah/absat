'use client'

import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

const ease = [0.22, 1, 0.36, 1] as const

type ScrollRevealProps = {
  children: ReactNode
  amount?: number
  delay?: number
  y?: number
}

export function ScrollReveal({ children, amount = 0.16, delay = 0, y = 34 }: ScrollRevealProps) {
  const reduceMotion = useReducedMotion()
  const hidden = reduceMotion ? { opacity: 1 } : { opacity: 0, y }
  const shown = reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }

  return (
    <motion.div
      initial={hidden}
      whileInView={shown}
      viewport={{ once: true, amount }}
      transition={{ duration: 0.68, delay, ease }}
    >
      {children}
    </motion.div>
  )
}
