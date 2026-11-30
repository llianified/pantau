import { Tag } from '@/components/dashboard/panel'
import { formatUSD } from '@/lib/format'
import { CAPITAL_TONE, capitalState } from '@/lib/sharing-capital'

export function CapitalMeter({ label, leftUsd, totalUsd, ratio }: { label: string; leftUsd: number; totalUsd: number; ratio: number }) {
  const state = capitalState(ratio)
  const percent = Math.round(ratio * 100)

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2 text-xs @md:text-sm">
        <span className="opacity-70">{label}</span>
        <Tag tone={CAPITAL_TONE[state]}>{state === 'utuh' ? 'modal utuh' : `modal ${state}`}</Tag>
      </div>
      <p className="font-bold tabular-nums">
        {formatUSD(leftUsd)}
        <span className="font-normal opacity-70"> / {formatUSD(totalUsd)}</span>
      </p>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}% modal masih di provider`}
        className="flex h-3 items-center gap-2"
      >
        <span className="h-full flex-1 border border-current p-px">
          <span className="block h-full bg-current transition-[width] duration-500" style={{ width: `${percent}%` }} />
        </span>
        <span aria-hidden="true" className="w-9 shrink-0 text-right text-[11px] font-bold tabular-nums">
          {percent}%
        </span>
      </div>
    </div>
  )
}
