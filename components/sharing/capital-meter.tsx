'use client'

import { motion } from 'motion/react'
import { ENTER_EASE } from '@/components/orders/touch'
import { formatUSD } from '@/lib/format'

/** How much of the friends' capital is still unspent. Empty is the expected end of an investment, not an alarm. */
export function CapitalMeter({ label, remainingUsd, depositUsd }: { label: string; remainingUsd: number; depositUsd: number }) {
  const ratio = depositUsd > 0 ? Math.min(Math.max(remainingUsd / depositUsd, 0), 1) : 0
  const percent = Math.round(ratio * 100)

  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs opacity-70 @md:text-sm">{label}</p>
      <p className="font-bold tabular-nums">
        {formatUSD(remainingUsd)}
        <span className="font-normal opacity-70">
          {' / '}
          {formatUSD(depositUsd)} modal
        </span>
      </p>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`sisa ${percent}% dari modal ${formatUSD(depositUsd)}`}
        className="flex h-3 items-center gap-2"
      >
        <span className="h-full flex-1 border border-current p-px">
          <motion.span
            className="block h-full bg-current"
            initial={{ width: 0 }}
            animate={{ width: `${percent}%` }}
            transition={{ duration: 0.9, delay: 0.2, ease: ENTER_EASE }}
          />
        </span>
        <span aria-hidden="true" className="w-10 shrink-0 text-right text-[11px] font-bold tabular-nums">
          {`${percent}%`}
        </span>
      </div>
    </div>
  )
}
