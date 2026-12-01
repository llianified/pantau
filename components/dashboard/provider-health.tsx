import { Secret } from '@/components/motion/secret'
import { formatUSD } from '@/lib/format'
import type { ProviderHealth } from '@/lib/types'
import { cn } from '@/lib/utils'

const MAX_RUNWAY_DAYS = 30

/** "± 2,4 hari"; hours under a day, and a cap so a barely used provider does not read as months. */
export function formatRunway(days: number) {
  if (days >= MAX_RUNWAY_DAYS) return `> ${MAX_RUNWAY_DAYS} hari`
  if (days < 1) return `± ${Math.max(1, Math.round(days * 24))} jam`
  return `± ${days.toLocaleString('id-ID', { maximumFractionDigits: 1 })} hari`
}

function Cell({ label, children, warn }: { label: string; children: React.ReactNode; warn?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 px-2 py-1.5">
      <dt className="truncate text-muted-foreground">{label}</dt>
      <dd className={cn('truncate font-bold', warn && 'text-warning')}>{children}</dd>
    </div>
  )
}

/**
 * Under a provider's balance: how long it lasts at the last 7 days' pace, and how today's orders through it ended.
 * A partner's stats carry no runway or spend, only whether it is low, so `masked` shows those two as hidden.
 */
export function ProviderHealthStats({ health, masked = false }: { health: ProviderHealth; masked?: boolean }) {
  const ended = health.done + health.failed

  return (
    <dl className="grid grid-cols-3 divide-x divide-dashed divide-border border border-dashed border-border text-[11px] tabular-nums">
      <Cell label="habis" warn={health.lowRunway}>
        {masked ? (
          <Secret text="± ••• hari" />
        ) : health.runwayDays === null || health.runwayDays === undefined ? (
          'belum terpakai'
        ) : (
          formatRunway(health.runwayDays)
        )}
      </Cell>
      <Cell label="pakai/hari">
        {masked ? <Secret format="usd" /> : health.burnUsdPerDay ? formatUSD(health.burnUsdPerDay) : '—'}
      </Cell>
      <Cell label="sukses" warn={health.lowSuccess}>
        {ended > 0 ? (
          <>
            {Math.round((health.done / ended) * 100)}%
            <span className="font-normal text-muted-foreground">
              {' · '}
              {ended}
              <span className="sr-only"> order hari ini</span>
            </span>
          </>
        ) : (
          '—'
        )}
      </Cell>
    </dl>
  )
}
