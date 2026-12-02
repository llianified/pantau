'use client'

import { motion } from 'motion/react'
import { cn } from '@/lib/utils'

const toneClass = {
  success: 'text-success',
  warning: 'text-warning',
} as const

/** A rubber stamp slammed onto a finished deposit: double frame, tilted, inked in the status colour. */
export function Stamp({
  children,
  sub,
  tone,
  size = 'lg',
  className,
}: {
  children: React.ReactNode
  sub?: React.ReactNode
  tone: keyof typeof toneClass
  size?: 'sm' | 'lg'
  className?: string
}) {
  const tilt = size === 'lg' ? -8 : -5
  return (
    <motion.span
      className={cn(
        'stamp-ink inline-flex shrink-0 flex-col items-center font-bold uppercase leading-none select-none',
        'border-current outline outline-current',
        size === 'lg'
          ? 'gap-1 border-2 px-2.5 py-1.5 text-sm tracking-[0.25em] outline-1 outline-offset-2'
          : 'border px-1.5 py-1 text-[10px] tracking-[0.2em] outline-1 outline-offset-1',
        toneClass[tone],
        className,
      )}
      initial={{ scale: 1.9, opacity: 0, rotate: tilt - 14 }}
      animate={{ scale: 1, opacity: 1, rotate: tilt }}
      transition={{ type: 'spring', stiffness: 520, damping: 20, mass: 0.7 }}
    >
      <span className="-mr-[0.25em]">{children}</span>
      {sub && <span className="text-[9px] tracking-[0.15em] normal-case opacity-90">{sub}</span>}
    </motion.span>
  )
}
