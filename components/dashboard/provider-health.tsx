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

function Runway({ health }: { health: ProviderHealth }) {
  // A partner's stats carry no runway, only whether it is low.
  if (health.runwayDays === undefined) {
    return health.lowRunway ? <span className="font-bold text-warning">saldo menipis</span> : null
  }
  return (
    <>
      <span className={cn(health.lowRunway && 'font-bold text-warning')}>
        {health.runwayDays === null ? 'belum terpakai 7 hari' : `habis ${formatRunway(health.runwayDays)}`}
      </span>
      {!!health.burnUsdPerDay && <span>{formatUSD(health.burnUsdPerDay)}/hari</span>}
    </>
  )
}

/** Under a provider's balance: how long it lasts at the last 7 days' pace, and how today's orders through it ended. */
export function ProviderHealthLine({ health }: { health: ProviderHealth }) {
  const ended = health.done + health.failed
  return (
    <p className="flex flex-wrap gap-x-2 text-[11px] text-muted-foreground tabular-nums">
      <Runway health={health} />
      <span className={cn(health.lowSuccess && 'font-bold text-warning')}>
        {ended > 0 ? `sukses ${Math.round((health.done / ended) * 100)}% (${ended} order)` : 'sukses —'}
      </span>
    </p>
  )
}
