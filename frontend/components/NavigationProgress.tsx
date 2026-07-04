'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'

export function NavigationProgress() {
  const pathname  = usePathname()
  const [visible, setVisible]  = useState(false)
  const [pct,     setPct]      = useState(0)
  const timerRef  = useRef<ReturnType<typeof setTimeout>[]>([])

  function clearTimers() {
    timerRef.current.forEach(clearTimeout)
    timerRef.current = []
  }

  useEffect(() => {
    clearTimers()
    setVisible(true)
    setPct(0)

    timerRef.current.push(setTimeout(() => setPct(65),  60))
    timerRef.current.push(setTimeout(() => setPct(85),  200))
    timerRef.current.push(setTimeout(() => setPct(100), 340))
    timerRef.current.push(setTimeout(() => setVisible(false), 560))

    return clearTimers
  }, [pathname])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="nav-progress"
          className="fixed top-0 left-0 z-[9999] h-[2px] pointer-events-none"
          style={{
            background: 'linear-gradient(90deg, var(--accent), #22D3EE 80%, rgba(var(--accent-rgb),0))',
            boxShadow: '0 0 10px rgba(var(--accent-rgb),0.55)',
            width: `${pct}%`,
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
          transition={{ duration: 0.0 }}
        />
      )}
    </AnimatePresence>
  )
}
