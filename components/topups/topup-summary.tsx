'use client'

import { Swatch } from '@/components/dashboard/panel'
import { RollingNumber } from '@/components/motion/rolling-number'
import { formatIDR } from '@/lib/format'
import type { OrderSource } from '@/lib/order-types'
import type { TopupFeed, TopupSummary } from '@/lib/topup-types'
import { cn } from '@/lib/utils'

type Metric = keyof TopupSummary

const METRICS: {
  key: Metric
  label: string
  money?: boolean
  alert?: boolean
  goodWhen?: 'up' | 'down'
  className?: string
}[] = [
  { key: 'amount', label: 'masuk hari ini', money: true, goodWhen: 'up', className: 'col-span-2 lg:col-span-1' },
  { key: 'bonus', label: 'bonus topup', money: true, className: 'col-span-2 lg:col-span-1' },
  { key: 'created', label: 'topup', goodWhen: 'up' },
  { key: 'paid', label: 'lunas', goodWhen: 'up' },
  { key: 'pending', label: 'menunggu' },
  { key: 'issues', label: 'masalah', alert: true, goodWhen: 'down' },
]

const SOURCES: OrderSource[] = ['ping', 'nokosly']

function format(value: number | null, money?: boolean) {
  if (value === null) return '—'
  return money ? formatIDR(value) : value.toLocaleString('id-ID')
}

function conversion(summary: TopupFeed['summary']) {
  const created = SOURCES.reduce((sum, s) => sum + (summary[s]?.created ?? 0), 0)
  const paid = SOURCES.reduce((sum, s) => sum + (summary[s]?.paid ?? 0), 0)
  return created > 0 ? Math.round((Math.min(paid, created) / created) * 100) : null
}

export function TopupSummaryBar({ summary }: { summary: TopupFeed['summary'] }) {
  const rate = conversion(summary)

  return (
    <section aria-labelledby="summary-title" className="shrink-0">
      <h2 id="summary-title" className="sr-only">
        Ringkasan topup hari ini
      </h2>
      {/* Mobile merges the metrics into one divided block; from sm up each metric gets its own box. */}
      <dl className="grid grid-cols-4 border border-dashed border-border bg-card sm:gap-2 sm:border-0 sm:bg-transparent lg:grid-cols-6">
        {METRICS.map((metric, index) => {
          const total = SOURCES.reduce((sum, s) => sum + (summary[s]?.[metric.key] ?? 0), 0)
          const flagged = metric.alert && total > 0
          const next = METRICS[index + 1]
          const dividerRight = next !== undefined && Boolean(metric.money) === Boolean(next.money)
          const hero = metric.key === 'amount'
          const quiet = hero ? 'text-muted-foreground sm:text-background/70' : 'text-muted-foreground'
          return (
            <div
              key={metric.key}
              className={cn(
                'flex min-w-0 flex-col gap-0.5 border-dashed px-2.5 py-1.5 sm:gap-1 sm:border sm:border-solid sm:bg-card sm:px-3 sm:py-2.5',
                metric.money && 'border-b',
                dividerRight && 'border-r',
                flagged ? 'border-danger bg-danger/10 text-danger sm:bg-danger/10' : 'border-border',
                hero && 'sm:border-foreground sm:bg-foreground sm:text-background',
                metric.className,
              )}
            >
              <dt className={cn('truncate text-[11px] sm:text-xs', quiet)}>{metric.label}</dt>
              <dd
                className={cn(
                  'truncate font-bold tracking-tight tabular-nums',
                  metric.money ? 'text-lg sm:text-2xl' : 'text-base sm:text-xl',
                  flagged && 'text-glow',
                )}
              >
                <RollingNumber
                  value={total}
                  format={metric.money ? 'idr' : 'count'}
                  goodWhen={metric.goodWhen}
                />
                {metric.key === 'paid' && rate !== null && (
                  <span className="ml-1.5 text-[11px] font-normal tracking-normal text-muted-foreground sm:text-xs">
                    <span className="sr-only">konversi </span>
                    {rate}%
                  </span>
                )}
              </dd>
              <dd className={cn('hidden flex-wrap gap-x-3 gap-y-0.5 text-[11px] tabular-nums sm:flex', quiet)}>
                {SOURCES.map((source) => (
                  <span key={source} className="flex items-center gap-1">
                    <Swatch
                      source={source}
                      className={cn('size-2', hero && (source === 'ping' ? 'sm:bg-background' : 'sm:border-background'))}
                    />
                    <span className="sr-only">{source}:</span>
                    {format(summary[source]?.[metric.key] ?? null, metric.money)}
                  </span>
                ))}
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}
