'use client'

import { motion, useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'

/** A slightly wobbly double stroke, like a pen underlining a figure twice; drawn in a 100 × 12 box and stretched to fit. */
const STROKES = ['M2 6.5 C 22 4, 48 8.5, 72 5.5 S 92 4.5, 98 6', 'M6 10 C 30 8, 56 11.5, 80 9 S 94 8.5, 97 9.5']

/**
 * Marks the one amount the owner will actually transfer, so it stands out among the other figures. Decorative only: the
 * label next to it says what it is.
 */
export function SketchUnderline({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion()
  return (
    <span className={cn('relative inline-block', className)}>
      {children}
      <svg
        aria-hidden="true"
        viewBox="0 0 100 12"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 -bottom-2 h-2.5 w-full overflow-visible text-warning"
      >
        {STROKES.map((d, index) => (
          <motion.path
            key={d}
            d={d}
            fill="none"
            stroke="currentColor"
            strokeWidth={2.25}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={reduceMotion ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.45, delay: 0.5 + index * 0.25, ease: 'easeOut' }}
          />
        ))}
      </svg>
    </span>
  )
}
