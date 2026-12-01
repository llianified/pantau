'use client'

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect, useState } from 'react'
import { Secret } from '@/components/motion/secret'
import { formatIDR, formatUSD } from '@/lib/format'
import { cn } from '@/lib/utils'

const percent = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })
const count = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

export const FORMATS = {
  idr: (v: number) => formatIDR(v),
  'idr-signed': (v: number) => formatIDR(v, { sign: true }),
  usd: (v: number) => formatUSD(v),
  percent: (v: number) => `${percent.format(v)}%`,
  count: (v: number) => count.format(Math.round(v)),
} satisfies Record<string, (v: number) => string>

export type NumberFormat = keyof typeof FORMATS

// Smallest change worth announcing. Smaller moves still roll quietly and accumulate until they cross it.
export const MIN_CHANGE: Record<NumberFormat, number> = {
  idr: 500,
  'idr-signed': 500,
  usd: 0.05,
  percent: 0.1,
  count: 1,
}

const EPSILON = 1e-9

export type SignificantChange = { id: number; diff: number }

export function useSignificantChange(value: number, threshold: number) {
  const [baseline, setBaseline] = useState(value)
  const [change, setChange] = useState<SignificantChange | null>(null)

  if (Math.abs(value - baseline) >= threshold - EPSILON) {
    setBaseline(value)
    setChange({ id: (change?.id ?? 0) + 1, diff: value - baseline })
  }

  return change
}

const deltaPositionClass = {
  right: 'left-full ml-2',
  left: 'right-full mr-2',
}

export function AnimatedNumber({
  value,
  format = 'idr',
  minChange,
  delta,
  deltaTone = true,
  deltaClassName,
  className,
  masked = false,
}: {
  value: number
  format?: NumberFormat
  minChange?: number
  delta?: 'right' | 'left'
  deltaTone?: boolean
  deltaClassName?: string
  className?: string
  /** Show a placeholder instead: the partner's view of an owner-only number. */
  masked?: boolean
}) {
  const reduceMotion = useReducedMotion()
  const motionValue = useMotionValue(value)
  const text = useTransform(motionValue, FORMATS[format])
  const change = useSignificantChange(value, minChange ?? MIN_CHANGE[format])

  useEffect(() => {
    if (reduceMotion) {
      motionValue.jump(value)
      return
    }
    const controls = animate(motionValue, value, { duration: 0.9, ease: [0.16, 1, 0.3, 1] })
    return () => controls.stop()
  }, [value, reduceMotion, motionValue])

  if (masked) return <Secret format={format} className={className} />

  const up = (change?.diff ?? 0) > 0
  const formatDelta = format === 'idr-signed' ? FORMATS.idr : FORMATS[format]

  return (
    <span className={cn('relative', className)}>
      <motion.span>{text}</motion.span>
      {change && (
        <motion.span
          key={`flash-${change.id}`}
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-1 inset-y-0 bg-current"
          initial={{ opacity: 0.22 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 1.1, ease: 'easeOut' }}
        />
      )}
      {delta && change && (
        <motion.span
          key={`delta-${change.id}`}
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-y-0 flex items-center whitespace-nowrap text-[11px] leading-none font-bold tracking-normal',
            deltaPositionClass[delta],
            deltaTone && (up ? 'text-success' : 'text-danger'),
            deltaClassName,
          )}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: [0, 1, 1, 0], y: [4, 0, 0, -4] }}
          transition={{ duration: 2.4, times: [0, 0.12, 0.75, 1] }}
        >
          {up ? '▲ ' : '▼ '}
          {formatDelta(Math.abs(change.diff))}
        </motion.span>
      )}
    </span>
  )
}
