import { Tag } from '@/components/dashboard/panel'
import { formatUSD } from '@/lib/format'
import { POOL_STATUS, poolState } from '@/lib/sharing-pool'

export function PoolMeter({ label, nowUsd, startUsd, ratio }: { label: string; nowUsd: number; startUsd: number; ratio: number }) {
  const status = POOL_STATUS[poolState(ratio)]
  const percent = Math.round(Math.min(ratio, 1) * 100)
  const over = ratio > 1

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2 text-xs @md:text-sm">
        <span className="opacity-70">{label}</span>
        <Tag tone={status.tone}>{status.label}</Tag>
      </div>
      <p className="font-bold tabular-nums">
        {formatUSD(nowUsd)}
        <span className="font-normal opacity-70"> / {formatUSD(startUsd)} modal awal</span>
      </p>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${over ? 'lebih dari 100' : percent}% dari modal awal gabungan, ${status.label}`}
        className="flex h-3 items-center gap-2"
      >
        <span className="h-full flex-1 border border-current p-px">
          <span className="block h-full bg-current transition-[width] duration-500" style={{ width: `${percent}%` }} />
        </span>
        <span aria-hidden="true" className="w-10 shrink-0 text-right text-[11px] font-bold tabular-nums">
          {over ? '100%+' : `${percent}%`}
        </span>
      </div>
    </div>
  )
}
