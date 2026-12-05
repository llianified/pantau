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
      <dl className="grid grid-cols-2 border border-dashed border-border sm:gap-2 sm:border-0 lg:grid-cols-4">
        {METRICS.map((metric, index) => (
          <div
            key={metric.key}
            className={cn(
              'flex min-w-0 flex-col gap-0.5 border-dashed border-border px-2.5 py-1.5 sm:gap-1 sm:border sm:py-2',
              index % 2 === 0 && 'border-r',
              index < 2 && 'border-b',
            )}
          >
            <dt className="flex items-center gap-1.5 truncate text-[11px] text-muted-foreground sm:text-xs">
              {metric.tone && (
                <span aria-hidden="true" className={cn('size-1.5 shrink-0 bg-current', toneText[metric.tone])} />
              )}
              {metric.label}
            </dt>
            <dd className="font-sans truncate text-lg font-bold tabular-nums sm:text-xl">
              <RollingNumber value={metric.tally(summary).total} masked={partner} />
            </dd>
            <dd className={cn('truncate text-[11px] tabular-nums', metric.tone ? toneText[metric.tone] : 'text-muted-foreground')}>
              {metric.note(summary)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
