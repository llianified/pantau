'use client'

import { AnimatePresence, motion } from 'motion/react'
import { SNAP_SPRING } from '@/components/orders/touch'
import { cn } from '@/lib/utils'

/** Dashed frame around the picked bar; it slides between bars as the finger moves. Needs a LayoutGroup per chart. */
export function ScrubCursor() {
  return (
    <motion.span
      layoutId="cursor"
      aria-hidden="true"
      className="pointer-events-none absolute -inset-x-px inset-y-0 z-10 border-x border-dashed border-foreground/70 bg-foreground/[0.06]"
      transition={SNAP_SPRING}
    />
  )
}

/** One line that reads out the picked bar, or a hint while nothing is picked. */
export function ScrubReadout({
  hint,
  align = 'end',
  children,
}: {
  hint: string
  align?: 'start' | 'end'
  children: React.ReactNode
}) {
  const picked = Boolean(children)
  return (
    <span
      className={cn(
        'relative flex min-w-0 flex-1 overflow-hidden text-[11px] tabular-nums',
        align === 'end' ? 'justify-end' : 'justify-start',
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {picked ? (
          <motion.span
            key="picked"
            className="flex min-w-0 items-center gap-2 truncate whitespace-nowrap"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
          >
            {children}
          </motion.span>
        ) : (
          <motion.span
            key="hint"
            className="truncate text-muted-foreground/70"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            {'# '}
            {hint}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}
