'use client'

import { AnimatePresence, motion } from 'motion/react'
import { SYNC } from '@/components/orders/touch'
import { cn } from '@/lib/utils'

const FLIP_TRANSITION = { duration: 0.28, ease: SYNC.ease } as const

/**
 * A value that ticks over when it changes: the old one drops out below while the new one drops in from above, both in
 * the same grid cell so the line never reflows mid-swap.
 */
export function Flip({ k, children, className }: { k: string | number; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-grid', className)}>
      <AnimatePresence initial={false}>
        <motion.span
          key={k}
          className="[grid-area:1/1]"
          initial={{ opacity: 0, y: '-0.6em' }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: '0.6em' }}
          transition={FLIP_TRANSITION}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/**
 * Height plus the parent's flex `gap` (in px) on the side it folds into. A zero-height flex item still owns a gap, so
 * without pulling that gap in too the column would spring by `gap` px the moment the item mounts or unmounts.
 */
export function gapFold(gap = 0, edge: 'top' | 'bottom' = 'top') {
  const margin = edge === 'top' ? 'marginTop' : 'marginBottom'
  return {
    initial: { height: 0, opacity: 0, [margin]: -gap },
    animate: { height: 'auto', opacity: 1, [margin]: 0 },
    exit: { height: 0, opacity: 0, [margin]: -gap },
  }
}

/** Grows open and folds shut on the shared clock, for lines that come and go under a form. */
export function Collapse({
  show,
  children,
  className,
  gap,
  edge,
}: {
  show: boolean
  children: React.ReactNode
  className?: string
  /** The parent column's gap in px; `edge="bottom"` when this is the column's first item. */
  gap?: number
  edge?: 'top' | 'bottom'
}) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          key="collapse"
          className={cn('overflow-hidden', className)}
          {...gapFold(gap, edge)}
          transition={SYNC}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function ErrorLine({ children, size = 'xs' }: { children: React.ReactNode; size?: 'xs' | '11' }) {
  return (
    <p role="alert" className={cn('flex items-start gap-2', size === 'xs' ? 'text-xs' : 'text-[11px]')}>
      <span className="shrink-0 bg-danger px-1.5 font-bold text-background">err</span>
      <span className="text-pretty">{children}</span>
    </p>
  )
}
