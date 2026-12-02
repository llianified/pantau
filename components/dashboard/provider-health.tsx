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

/** "772 ms" under a second, "3,4 dtk" above it. */
export function formatLatency(ms: number) {
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} dtk`
}

/** "97,1%", rounded down so a few failures never read as 100%. */
function formatOkRate(rate: number) {
  return `${(Math.floor(rate * 1000) / 10).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`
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
 * Under a provider's balance: how long it lasts at the last 7 days' pace and how today's orders through it ended, then
 * how Ping's calls to its API went over the last hour.
 */
export function ProviderHealthStats({ health }: { health: ProviderHealth }) {
  const ended = health.done + health.failed
  // Without a 7-day spend there is no runway to show.
  const showRunway = health.runwayDays !== undefined
  const { api } = health

  return (
    <div className="flex flex-col">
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
      {api && (
        <dl className="grid grid-cols-2 divide-x divide-dashed divide-border border border-t-0 border-dashed border-border text-[11px] tabular-nums">
          <Cell label="api ok · 1 jam" warn={api.lowOk}>
            {formatOkRate(api.okRate)}
            <span className="font-normal text-muted-foreground">
              {' · '}
              {api.calls.toLocaleString('id-ID')}
              <span className="sr-only"> panggilan{api.lowOk && ', rendah'}</span>
            </span>
          </Cell>
          <Cell label="respons p95" warn={api.slow}>
            {formatLatency(api.p95Ms)}
            {api.slow && <span className="sr-only">, lambat</span>}
          </Cell>
        </dl>
      )}
    </div>
  )
}
