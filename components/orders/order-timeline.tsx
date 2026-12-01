'use client'

import { motion, useReducedMotion } from 'motion/react'
import { LINE_VARIANTS } from '@/components/orders/touch'
import { formatTime } from '@/lib/format'
import { formatClock, msBetween, orderTimeline, type StepState, timelineReach } from '@/lib/order-detail'
import type { FeedOrder } from '@/lib/order-types'
import { cn } from '@/lib/utils'

// The rail is drawn like a plotter, at a constant speed, so each node lights up exactly when the line reaches it.
const SECONDS_PER_STEP = 0.16
const RAIL_DELAY = 0.12

const STATE_TEXT: Record<StepState, string> = {
  done: 'selesai',
  current: 'berjalan',
  pending: 'belum',
  skipped: 'dilewati',
  ended: 'berhenti',
  failed: 'gagal',
}

type LiveTone = 'info' | 'highlight' | 'warning'

const LIVE_FILL: Record<LiveTone, string> = { info: 'bg-info', highlight: 'bg-highlight', warning: 'bg-warning' }
const LIVE_RING: Record<LiveTone, string> = { info: 'border-info', highlight: 'border-highlight', warning: 'border-warning' }

function nodeClass(state: StepState, live: LiveTone) {
  switch (state) {
    case 'done':
      return 'bg-foreground'
    case 'current':
      return LIVE_FILL[live]
    case 'pending':
      return 'border border-dashed border-muted-foreground'
    case 'skipped':
      return 'border border-muted-foreground'
    case 'ended':
      return 'bg-muted-foreground'
    case 'failed':
      return 'bg-danger'
  }
}

function Countdown({ order, nowMs }: { order: FeedOrder; nowMs: number }) {
  if (!order.expiresAt) return null
  const total = Date.parse(order.expiresAt) - Date.parse(order.createdAt)
  const left = Math.max(0, Date.parse(order.expiresAt) - nowMs)
  const ratio = total > 0 ? left / total : 0
  const urgent = left < 3 * 60_000

  return (
    <div className="flex items-center gap-2 text-[11px]">
      <span className="shrink-0 text-muted-foreground">sisa waktu</span>
      <span
        role="progressbar"
        aria-label="sisa waktu sebelum order kedaluwarsa"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ratio * 100)}
        className="hatch relative h-2 flex-1 overflow-hidden text-border"
      >
        <motion.span
          className={cn('absolute inset-0 origin-left', urgent ? 'bg-warning' : 'bg-info')}
          initial={false}
          animate={{ scaleX: ratio }}
          transition={{ duration: 1, ease: 'linear' }}
        />
      </span>
      <span className={cn('w-12 shrink-0 text-right font-bold tabular-nums', urgent && 'text-warning')}>
        {formatClock(left)}
      </span>
    </div>
  )
}

export type RailStep = { key: string; label: string; at: string | null; state: StepState }

/** Steps on a rail drawn like a plotter; each node lights up as the line reaches it. */
export function StepRail({
  steps,
  label,
  live = 'info',
  railColor = 'bg-foreground',
}: {
  steps: RailStep[]
  label: string
  live?: LiveTone
  railColor?: string
}) {
  const reduceMotion = useReducedMotion()
  const reach = timelineReach(steps)
  const column = 100 / steps.length
  const inset = `${column / 2}%`

  return (
    <ol
      aria-label={label}
      className="relative grid"
      style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
    >
      <span aria-hidden="true" className="absolute top-[5px] h-px bg-border" style={{ left: inset, right: inset }} />
      <motion.span
        aria-hidden="true"
        className={cn('absolute top-[5px] h-px origin-left', railColor)}
        style={{ left: inset, width: `${reach * column}%` }}
          initial={reduceMotion ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: reach * SECONDS_PER_STEP, ease: 'linear', delay: RAIL_DELAY }}
        />

        {steps.map((step, index) => {
          const previous = steps
            .slice(0, index)
            .reduce<string | null>((last, s) => s.at ?? last, null)
          const delta = step.at ? msBetween(previous, step.at) : null
          const delay = RAIL_DELAY + index * SECONDS_PER_STEP
          return (
            <li key={step.key} className="flex min-w-0 flex-col items-center gap-1 px-0.5 text-center">
              <span className="relative flex size-2.75 items-center justify-center">
                <motion.span
                  aria-hidden="true"
                  className={cn('size-2.75', nodeClass(step.state, live))}
                  initial={reduceMotion ? false : { scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 700, damping: 20, delay }}
                />
                {step.state === 'current' && !reduceMotion && (
                  <motion.span
                    aria-hidden="true"
                    className={cn('absolute inset-0 border', LIVE_RING[live])}
                    initial={{ scale: 1, opacity: 0 }}
                    animate={{ scale: [1, 2.8], opacity: [0.9, 0] }}
                    transition={{ duration: 1.3, ease: 'easeOut', repeat: Number.POSITIVE_INFINITY, delay }}
                  />
                )}
              </span>
              <span
                className={cn(
                  'line-clamp-2 text-[11px] leading-tight',
                  step.state === 'pending' || step.state === 'skipped' ? 'text-muted-foreground' : 'font-bold',
                  step.state === 'skipped' && 'line-through',
                  step.state === 'failed' && 'text-danger',
                )}
              >
                {step.label}
                <span className="sr-only">: {STATE_TEXT[step.state]}</span>
              </span>
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {step.at ? formatTime(step.at) : step.state === 'current' ? 'sekarang' : '—'}
              </span>
              {delta !== null && delta >= 0 && (
                <span className="text-[10px] text-muted-foreground tabular-nums">+{formatClock(delta)}</span>
              )}
            </li>
          )
        })}
    </ol>
  )
}

export function OrderTimeline({ order, nowMs }: { order: FeedOrder; nowMs: number }) {
  const live = order.status === 'kode' ? 'highlight' : 'info'
  const railColor = order.status === 'gagal' ? 'bg-danger' : order.status === 'batal' ? 'bg-muted-foreground' : 'bg-foreground'

  return (
    <motion.div variants={LINE_VARIANTS} className="flex flex-col gap-3 py-1">
      <StepRail steps={orderTimeline(order)} label="perjalanan order" live={live} railColor={railColor} />
      {order.status === 'aktif' && <Countdown order={order} nowMs={nowMs} />}
    </motion.div>
  )
}
