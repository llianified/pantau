'use client'

import { motion } from 'motion/react'
import { cn } from '@/lib/utils'

const toneClass = {
  live: 'bg-foreground',
  sync: 'bg-info',
  err: 'bg-danger',
}

export function RefreshMeter({
  cycleKey,
  seconds,
  status,
}: {
  cycleKey?: string
  seconds: number
  status: keyof typeof toneClass
}) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -bottom-px h-px overflow-hidden">
      <motion.span
        key={cycleKey ?? 'connecting'}
        className={cn('block h-full origin-left transition-colors', toneClass[status])}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: seconds, ease: 'linear' }}
      />
    </span>
  )
}
