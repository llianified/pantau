'use client'

import { Swatch } from '@/components/dashboard/panel'
import { RollingNumber } from '@/components/motion/rolling-number'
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

function totalOf(summary: OrderFeed['summary'], key: Metric) {
  return SOURCES.reduce((sum, s) => sum + (summary[s]?.[key] ?? 0), 0)
}

/** The summary squeezed into one tappable line while the full one is folded away; tapping scrolls the feed back up. */
export function OrderMiniSummary({ summary, onExpand }: { summary: OrderFeed['summary']; onExpand: () => void }) {
  const issues = totalOf(summary, 'issues')
  return (
    <button
      type="button"
      onClick={onExpand}
      aria-label="Tampilkan ringkasan lengkap"
      className="flex h-8 w-full shrink-0 items-center gap-3 border lowercase border-dashed border-border px-2.5 text-[11px] text-muted-foreground tabular-nums transition-colors hover:border-foreground focus-visible:border-foreground focus-visible:outline-none pointer-coarse:h-9"
    >
      <span className="flex min-w-0 items-baseline gap-1.5">
        <span className="truncate">margin</span>
        <span data-flight-target="sum:margin" className="text-xs font-bold text-foreground">
          <RollingNumber value={totalOf(summary, 'margin')} goodWhen="up" />
        </span>
      </span>
      <span className="ml-auto flex shrink-0 items-baseline gap-1.5">
        aktif
        <span className="font-bold text-foreground">{totalOf(summary, 'active').toLocaleString('id-ID')}</span>
      </span>
      <span className={cn('flex shrink-0 items-baseline gap-1.5', issues > 0 && 'text-danger')}>
        masalah
        <span className="font-bold">{issues.toLocaleString('id-ID')}</span>
      </span>
      <span aria-hidden="true" className="shrink-0 text-foreground">
        ↑
      </span>
    </button>
  )
}

export function OrderSummary({ summary }: { summary: OrderFeed['summary'] }) {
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
              data-flight-target={`sum:${metric.key}`}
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
                  metric.money ? 'font-sans text-lg sm:text-xl' : 'font-sans text-base sm:text-lg',
                )}
              >
                <RollingNumber value={total} format={metric.money ? 'idr' : 'count'} goodWhen={metric.goodWhen} />
              </dd>
              <dd className="hidden flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums sm:flex">
                {SOURCES.map((source) => (
                  <span key={source} className="flex items-center gap-1">
                    <Swatch source={source} className="size-2" />
                    <span className="sr-only">{source}:</span>
                    {summary[source] ? format(summary[source][metric.key], metric.money) : '—'}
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
