'use client'

import { type HTMLMotionProps, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { ENTER_EASE } from '@/components/orders/touch'
import { cn } from '@/lib/utils'

export const OPEN_TRANSITION = { type: 'spring', duration: 0.5, bounce: 0 } as const

/** A detail panel that grows and swings down from its row header like a hinged flap. */
export const FOLD_PANEL = {
  style: { transformOrigin: 'top', transformPerspective: 700 },
  initial: { height: 0, opacity: 0, rotateX: -80 },
  animate: { height: 'auto', opacity: 1, rotateX: 0 },
  exit: {
    height: 0,
    opacity: 0,
    rotateX: -80,
    transition: {
      height: { ...OPEN_TRANSITION, duration: 0.32 },
      opacity: { duration: 0.18 },
      rotateX: { ...OPEN_TRANSITION, duration: 0.3 },
    },
  },
  transition: { height: OPEN_TRANSITION, opacity: { duration: 0.2 }, rotateX: OPEN_TRANSITION },
} satisfies HTMLMotionProps<'div'>

/** A plus that turns into a cross; the frame stays square so the column edge never wobbles. */
export function ToggleGlyph({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-5 shrink-0 items-center justify-center border transition-colors pointer-coarse:size-6',
        open
          ? 'border-foreground bg-foreground text-background'
          : 'border-border text-muted-foreground group-hover:border-foreground group-hover:text-foreground',
      )}
    >
      <motion.span
        className="block text-[13px] leading-none font-bold"
        initial={false}
        animate={{ rotate: open ? 135 : 0 }}
        transition={{ type: 'spring', stiffness: 520, damping: 26 }}
      >
        +
      </motion.span>
    </span>
  )
}

export function ArrivalGlow() {
  const fade = { delay: 1.6, duration: 2.4, ease: 'easeOut' } as const
  return (
    <>
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-foreground/10"
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={fade}
      />
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-0.5 bg-foreground"
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={fade}
      />
    </>
  )
}

/** The left rail that grows down an open row. */
export function OpenRail({ open }: { open: boolean }) {
  return (
    <motion.span
      aria-hidden="true"
      className="absolute inset-y-0 left-0 w-0.5 origin-top bg-foreground"
      initial={false}
      animate={{ scaleY: open ? 1 : 0 }}
      transition={OPEN_TRANSITION}
    />
  )
}

type Scan = { x: number; key: number }

/**
 * The press answers from the exact spot touched: a scan line opens out sideways from the finger.
 * Spread `onPointerDown` on a `relative isolate` element and render `scan` inside it.
 */
export function usePressScan(className = 'bg-foreground/15') {
  const reduceMotion = useReducedMotion()
  const [scan, setScan] = useState<Scan | null>(null)

  function onPointerDown(event: React.PointerEvent<HTMLElement>) {
    if (reduceMotion) return
    const rect = event.currentTarget.getBoundingClientRect()
    setScan({ x: event.clientX - rect.left, key: event.timeStamp })
  }

  const node = scan && (
    <motion.span
      key={scan.key}
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 -z-10', className)}
      style={{ transformOrigin: `${scan.x}px 50%` }}
      initial={{ scaleX: 0, opacity: 1 }}
      animate={{ scaleX: 1, opacity: 0 }}
      transition={{ scaleX: { duration: 0.42, ease: ENTER_EASE }, opacity: { duration: 0.55, delay: 0.12 } }}
      onAnimationComplete={() => setScan((current) => (current?.key === scan.key ? null : current))}
    />
  )

  return { onPointerDown, scan: node }
}

type Keyed = { source: string; id: string }

export const feedKey = (item: Keyed) => `${item.source}:${item.id}`

type Arrivals = { batch: number; keys: ReadonlySet<string> }

const NO_ARRIVALS: Arrivals = { batch: 0, keys: new Set() }

/** Items that were not in the previous snapshot. The snapshot present at mount never counts. */
export function useArrivals<T extends Keyed>(items: T[]) {
  const [snapshot, setSnapshot] = useState(items)
  const [arrivals, setArrivals] = useState(NO_ARRIVALS)

  if (items !== snapshot) {
    const known = new Set(snapshot.map(feedKey))
    const keys = new Set(items.map(feedKey).filter((key) => !known.has(key)))
    setSnapshot(items)
    setArrivals({ batch: arrivals.batch + (keys.size > 0 ? 1 : 0), keys })
  }

  return arrivals
}
