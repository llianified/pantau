'use client'

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Tag } from '@/components/dashboard/panel'
import { FORMATS, MIN_CHANGE, type NumberFormat, useSignificantChange } from '@/components/motion/animated-number'
import { Secret } from '@/components/motion/secret'
import { cn } from '@/lib/utils'

// Three stacked copies of 0–9 let a digit keep spinning in the trend direction across the 9 → 0 wrap.
const CELLS = Array.from({ length: 30 }, (_, index) => index % 10)
const HOME = 10
const SPIN = { type: 'spring', stiffness: 150, damping: 21, mass: 0.9 } as const
const IS_DIGIT = /\d/

type Trend = 1 | -1

const flashClass = {
  success: 'bg-success',
  danger: 'bg-danger',
}

function DigitColumn({ digit, trend, enter }: { digit: number; trend: Trend; enter: boolean }) {
  const reduceMotion = useReducedMotion()
  const start = HOME + (enter ? 0 : digit)
  const cell = useMotionValue(start)
  const y = useTransform(cell, (c) => `${(-c * 100) / CELLS.length}%`)
  const target = useRef(start)
  const entering = useRef(enter)

  useEffect(() => {
    const from = target.current
    const current = from % 10
    if (current === digit) return

    if (reduceMotion) {
      target.current = HOME + digit
      cell.jump(HOME + digit)
      return
    }

    const forward = trend > 0 || entering.current
    entering.current = false
    const steps = forward ? (digit - current + 10) % 10 : -((current - digit + 10) % 10)

    // Recentre on the middle copy before spinning; the copies are identical, so the jump is invisible.
    const recentre = HOME - (from - current)
    if (recentre !== 0) cell.jump(cell.get() + recentre)

    const to = HOME + current + steps
    target.current = to
    animate(cell, to, {
      ...SPIN,
      onComplete: () => {
        target.current = HOME + digit
        cell.jump(HOME + digit)
      },
    })
  }, [digit, trend, reduceMotion, cell])

  return (
    <span className="relative inline-block">
      <span className="invisible">{digit}</span>
      <span className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,#000_8%,#000_92%,transparent)]">
        <motion.span className="absolute inset-x-0 top-0 flex flex-col" style={{ y }}>
          {CELLS.map((value, index) => (
            <span key={index}>{value}</span>
          ))}
        </motion.span>
      </span>
    </span>
  )
}

/** Digits are keyed by place value from the right, so ones stay ones when the number gains a digit. */
function RollingText({ text, trend, enter }: { text: string; trend: Trend; enter: boolean }) {
  const chars = Array.from(text)
  const firstDigit = chars.findIndex((char) => IS_DIGIT.test(char))

  return chars.map((char, index) => {
    if (firstDigit === -1 || index < firstDigit) return <span key={`lead-${char}`}>{char}</span>
    const place = chars.length - index
    return IS_DIGIT.test(char) ? (
      <DigitColumn key={`digit-${place}`} digit={Number(char)} trend={trend} enter={enter} />
    ) : (
      <span key={`mark-${place}`}>{char}</span>
    )
  })
}

export function RollingNumber({
  value,
  format = 'idr',
  minChange,
  goodWhen,
  delta = false,
  className,
  masked = false,
}: {
  value: number
  format?: NumberFormat
  minChange?: number
  /** Which direction flashes green. Omit for a neutral flash. */
  goodWhen?: 'up' | 'down'
  /** Float a delta chip above the number after each significant change. */
  delta?: boolean
  className?: string
  /** Show a placeholder instead: the partner's view of an owner-only number. */
  masked?: boolean
}) {
  const text = FORMATS[format](value)
  const change = useSignificantChange(value, minChange ?? MIN_CHANGE[format])

  const [previous, setPrevious] = useState(value)
  const [trend, setTrend] = useState<Trend>(1)
  if (value !== previous) {
    setPrevious(value)
    setTrend(value > previous ? 1 : -1)
  }

  // Columns present on first paint stay put; only digits gained later spin in from zero.
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  if (masked) return <Secret format={format} className={className} />

  const up = (change?.diff ?? 0) > 0
  const tone = goodWhen ? (up === (goodWhen === 'up') ? 'success' : 'danger') : null
  const formatDelta = format === 'idr-signed' ? FORMATS.idr : FORMATS[format]

  return (
    <span className={cn('relative isolate inline-block', className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        <RollingText text={text} trend={trend} enter={mounted} />
      </span>
      {change && (
        <motion.span
          key={`flash-${change.id}`}
          aria-hidden="true"
          className={cn('pointer-events-none absolute -inset-x-1 inset-y-0 -z-10', tone ? flashClass[tone] : 'bg-current')}
          initial={{ opacity: tone ? 0.45 : 0.2 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 1.3, ease: 'easeOut' }}
        />
      )}
      {delta && change && (
        <motion.span
          key={`delta-${change.id}`}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-full left-0 mb-2 flex tracking-normal"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: [0, 1, 1, 0], y: [6, 0, 0, -8] }}
          transition={{ duration: 2.6, times: [0, 0.1, 0.75, 1] }}
        >
          <Tag tone={tone ?? 'neutral'}>
            {up ? '▲' : '▼'} {formatDelta(Math.abs(change.diff))}
          </Tag>
        </motion.span>
      )}
    </span>
  )
}
