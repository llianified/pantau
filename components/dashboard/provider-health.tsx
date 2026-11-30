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

/** Under a provider's balance: how long it lasts at the last 7 days' pace, and how today's orders through it ended. */
export function ProviderHealthStats({ health }: { health: ProviderHealth }) {
  const ended = health.done + health.failed
  // A partner's stats carry no runway or spend, only whether it is low (shown as a tag on the provider).
  const showRunway = health.runwayDays !== undefined

  return (
    <dl
      className={cn(
        'grid divide-x divide-dashed divide-border border border-dashed border-border text-[11px] tabular-nums',
        showRunway ? 'grid-cols-3' : 'grid-cols-1',
      )}
    >
      {showRunway && (
        <>
          <Cell label="habis" warn={health.lowRunway}>
            {health.runwayDays === null || health.runwayDays === undefined
              ? 'belum terpakai'
              : formatRunway(health.runwayDays)}
          </Cell>
          <Cell label="pakai/hari">{health.burnUsdPerDay ? formatUSD(health.burnUsdPerDay) : '—'}</Cell>
        </>
      )}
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
