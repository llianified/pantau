'use client'

import { motion, useReducedMotion } from 'motion/react'
import { formatUSD } from '@/lib/format'

const SEGMENTS = 24

/** How much of the friends' capital is still unspent. Empty is the expected end of an investment, not an alarm. */
export function CapitalMeter({ label, remainingUsd, depositUsd }: { label: string; remainingUsd: number; depositUsd: number }) {
  const reduceMotion = useReducedMotion()
  const ratio = depositUsd > 0 ? Math.min(Math.max(remainingUsd / depositUsd, 0), 1) : 0
  const percent = Math.round(ratio * 100)
  // Any capital left keeps at least one segment lit, so a nearly spent deposit never reads as empty.
  const filled = remainingUsd > 0 ? Math.max(1, Math.round(ratio * SEGMENTS)) : 0

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-xs @md:text-sm">
        <p className="min-w-0 opacity-70">{label}</p>
        <p className="shrink-0 font-bold tabular-nums">
          {formatUSD(remainingUsd)}
          <span className="font-normal opacity-70">
            {' / '}
            {formatUSD(depositUsd)}
          </span>
        </p>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`sisa ${percent}% dari modal ${formatUSD(depositUsd)}`}
        className="flex items-center gap-2"
      >
        <span className="flex h-3 flex-1 gap-0.5 border border-current p-0.5">
          {Array.from({ length: SEGMENTS }, (_, i) => {
            const lit = i < filled
            // The last lit segment is where the next order spends from, so it breathes like the payoff bar's next step.
            const edge = lit && i === filled - 1 && !reduceMotion
            return (
              <motion.span
                key={i}
                aria-hidden="true"
                className="flex-1 bg-current"
                initial={{ opacity: 0.15 }}
                animate={{ opacity: lit ? (edge ? [1, 0.4, 1] : 1) : 0.15 }}
                transition={
                  edge
                    ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut', delay: 0.15 + i * 0.02 }
                    : { duration: 0.25, delay: lit ? 0.15 + i * 0.02 : 0 }
                }
              />
            )
          })}
        </span>
        <span aria-hidden="true" className="w-9 shrink-0 text-right text-[11px] font-bold tabular-nums">
          {`${percent}%`}
        </span>
      </div>
    </div>
  )
}
