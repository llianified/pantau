'use client'

import { Swatch } from '@/components/dashboard/panel'
import { RollingNumber } from '@/components/motion/rolling-number'
import { Secret } from '@/components/motion/secret'
import { useIsPartner } from '@/components/viewer-context'
import { formatIDR } from '@/lib/format'
import type { OrderFeed, OrderSource, SourceSummary } from '@/lib/order-types'
import { cn } from '@/lib/utils'

type Metric = keyof SourceSummary

const METRICS: {
  key: Metric
  label: string
  money?: boolean
  alert?: boolean
  goodWhen?: 'up' | 'down'
  className?: string
}[] = [
  { key: 'margin', label: 'margin hari ini', money: true, goodWhen: 'up', className: 'col-span-4 lg:col-span-1' },
  { key: 'orders', label: 'order', goodWhen: 'up' },
  { key: 'done', label: 'selesai', goodWhen: 'up' },
  { key: 'active', label: 'aktif' },
  { key: 'issues', label: 'masalah', alert: true, goodWhen: 'down' },
]

const SOURCES: OrderSource[] = ['ping', 'nokosly']

function format(value: number, money?: boolean) {
  return money ? formatIDR(value) : value.toLocaleString('id-ID')
}

export function OrderSummary({ summary }: { summary: OrderFeed['summary'] }) {
  // A partner's feed carries no margin, so that metric shows masked.
  const partner = useIsPartner()
  return (
    <section aria-labelledby="summary-title" className="shrink-0">
      <h2 id="summary-title" className="sr-only">
        Ringkasan order hari ini
      </h2>
      {/* Mobile merges the metrics into one divided block; from sm up each metric gets its own box. */}
      <dl className="grid grid-cols-4 border border-dashed border-border sm:gap-2 sm:border-0 lg:grid-cols-5">
        {METRICS.map((metric, index) => {
          const total = SOURCES.reduce((sum, s) => sum + (summary[s]?.[metric.key] ?? 0), 0)
          const flagged = metric.alert && total > 0
          const isLast = index === METRICS.length - 1
          return (
            <div
              key={metric.key}
              className={cn(
                'flex min-w-0 gap-0.5 border-dashed px-2.5 py-1.5 sm:flex-col sm:gap-1 sm:border sm:py-2',
                metric.money
                  ? 'items-baseline justify-between border-b sm:items-stretch sm:justify-start'
                  : cn('flex-col', !isLast && 'border-r'),
                flagged ? 'border-danger bg-danger/10 text-danger sm:bg-transparent' : 'border-border',
                metric.className,
              )}
            >
              <dt className="truncate text-[11px] text-muted-foreground sm:text-xs">{metric.label}</dt>
              <dd
                className={cn(
                  'truncate font-bold tabular-nums',
                  metric.money ? 'text-lg sm:text-xl' : 'text-base sm:text-lg',
                )}
              >
                <RollingNumber
                  value={total}
                  format={metric.money ? 'idr' : 'count'}
                  goodWhen={metric.goodWhen}
                  masked={partner && metric.money}
                />
              </dd>
              <dd className="hidden flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums sm:flex">
                {SOURCES.map((source) => (
                  <span key={source} className="flex items-center gap-1">
                    <Swatch source={source} className="size-2" />
                    <span className="sr-only">{source}:</span>
                    {!summary[source] ? (
                      '—'
                    ) : partner && metric.money ? (
                      <Secret />
                    ) : (
                      format(summary[source][metric.key], metric.money)
                    )}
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
