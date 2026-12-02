import { RollingNumber } from '@/components/motion/rolling-number'
import { useIsPartner } from '@/components/viewer-context'
import { type BalanceSummary, formatPercent, share, type Tally } from '@/lib/balance-summary'
import { IDLE_AFTER_DAYS } from '@/lib/balance-types'
import { cn } from '@/lib/utils'

type Metric = {
  key: string
  label: string
  tally: (s: BalanceSummary) => Tally
  note: (s: BalanceSummary) => string
  tone?: 'danger' | 'warning' | 'success'
}

const METRICS: Metric[] = [
  {
    key: 'total',
    label: 'saldo tersimpan',
    tally: (s) => s,
    note: (s) => `${s.users.toLocaleString('id-ID')} user`,
  },
  {
    key: 'active',
    label: 'aktif ≤ 7 hari',
    tally: (s) => s.active,
    note: (s) => `${formatPercent(share(s.active.total, s.total))} saldo`,
    tone: 'success',
  },
  {
    key: 'idle',
    label: `mengendap > ${IDLE_AFTER_DAYS} hari`,
    tally: (s) => s.idle,
    note: (s) => `${formatPercent(share(s.idle.total, s.total))} saldo`,
    tone: 'danger',
  },
  {
    key: 'small',
    label: 'saldo < 5rb',
    tally: (s) => s.small,
    note: (s) => `${s.small.users.toLocaleString('id-ID')} user`,
    tone: 'warning',
  },
]

const toneText = {
  danger: 'text-danger',
  warning: 'text-warning',
  success: 'text-success',
}

export function BalanceSummaryBar({ summary }: { summary: BalanceSummary }) {
  // A partner's amounts are shares of the grand total, not rupiah; the user counts and percentages stay exact.
  const partner = useIsPartner()
  return (
    <section aria-labelledby="balance-summary-title" className="shrink-0">
      <h2 id="balance-summary-title" className="sr-only">
        Ringkasan saldo user
      </h2>
      <dl className="grid grid-cols-2 border border-dashed border-border bg-card sm:gap-2 sm:border-0 sm:bg-transparent lg:grid-cols-4">
        {METRICS.map((metric, index) => {
          const hero = !metric.tone
          const part = metric.tone ? Math.min(Math.max(share(metric.tally(summary).total, summary.total), 0), 1) : 0
          return (
            <div
              key={metric.key}
              className={cn(
                'relative flex min-w-0 flex-col gap-0.5 overflow-hidden border-dashed border-border px-2.5 py-1.5 sm:gap-1 sm:border sm:border-solid sm:bg-card sm:px-3 sm:py-2.5',
                index % 2 === 0 && 'border-r',
                index < 2 && 'border-b',
                hero && 'sm:border-foreground sm:bg-foreground sm:text-background',
              )}
            >
              <dt
                className={cn(
                  'flex items-center gap-1.5 truncate text-[11px] text-muted-foreground sm:text-xs',
                  hero && 'sm:text-background/70',
                )}
              >
                {metric.tone && (
                  <span aria-hidden="true" className={cn('size-1.5 shrink-0 bg-current', toneText[metric.tone])} />
                )}
                {metric.label}
              </dt>
              <dd className="truncate text-lg font-bold tracking-tight tabular-nums sm:text-2xl">
                <RollingNumber value={metric.tally(summary).total} masked={partner} />
              </dd>
              <dd
                className={cn(
                  'truncate text-[11px] tabular-nums',
                  metric.tone ? toneText[metric.tone] : 'text-muted-foreground',
                  hero && 'sm:text-background/70',
                )}
              >
                {metric.note(summary)}
              </dd>
              {metric.tone && (
                <span aria-hidden="true" className="absolute inset-x-0 bottom-0 hidden h-0.5 bg-current/10 sm:block">
                  <span
                    className={cn(
                      'block h-full bg-current transition-[width] duration-700 ease-out motion-reduce:transition-none',
                      toneText[metric.tone],
                    )}
                    style={{ width: `${part * 100}%` }}
                  />
                </span>
              )}
            </div>
          )
        })}
      </dl>
    </section>
  )
}
