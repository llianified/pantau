'use client'

import { Swatch } from '@/components/dashboard/panel'
import { RollingNumber } from '@/components/motion/rolling-number'
import { Secret } from '@/components/motion/secret'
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

function totalOf(summary: TopupFeed['summary'], key: Metric) {
  return SOURCES.reduce((sum, s) => sum + (summary[s]?.[key] ?? 0), 0)
}

/** The summary squeezed into one tappable line while the full one is folded away; tapping scrolls the feed back up. */
export function TopupMiniSummary({
  summary,
  masked = false,
  onExpand,
}: {
  summary: TopupFeed['summary']
  masked?: boolean
  onExpand: () => void
}) {
  const issues = totalOf(summary, 'issues')
  return (
    <button
      type="button"
      onClick={onExpand}
      aria-label="Tampilkan ringkasan lengkap"
      className="flex h-8 w-full shrink-0 items-center gap-3 border border-dashed border-border px-2.5 text-[11px] text-muted-foreground lowercase tabular-nums transition-colors hover:border-foreground focus-visible:border-foreground focus-visible:outline-none pointer-coarse:h-9"
    >
      <span className="flex min-w-0 items-baseline gap-1.5">
        <span className="truncate">masuk</span>
        <span data-flight-target="sum:amount" className="text-xs font-bold text-foreground">
          <RollingNumber value={totalOf(summary, 'amount')} goodWhen="up" masked={masked} />
        </span>
      </span>
      <span className="ml-auto flex shrink-0 items-baseline gap-1.5">
        menunggu
        <span className="font-bold text-foreground">{totalOf(summary, 'pending').toLocaleString('id-ID')}</span>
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

export function TopupSummaryBar({ summary, masked = false }: { summary: TopupFeed['summary']; masked?: boolean }) {
  const rate = conversion(summary)

  return (
    <section aria-labelledby="summary-title" className="shrink-0">
      <h2 id="summary-title" className="sr-only">
        Ringkasan topup hari ini
      </h2>
      {/* Mobile merges the metrics into one divided block; from sm up each metric gets its own box. */}
      <dl className="grid grid-cols-4 border border-dashed border-border sm:gap-2 sm:border-0 lg:grid-cols-6">
        {METRICS.map((metric, index) => {
          const total = SOURCES.reduce((sum, s) => sum + (summary[s]?.[metric.key] ?? 0), 0)
          const flagged = metric.alert && total > 0
          const hidden = masked && metric.key === 'amount'
          const next = METRICS[index + 1]
          const dividerRight = next !== undefined && Boolean(metric.money) === Boolean(next.money)
          return (
            <div
              key={metric.key}
              data-flight-target={`sum:${metric.key}`}
              className={cn(
                'flex min-w-0 flex-col gap-0.5 border-dashed px-2.5 py-1.5 sm:gap-1 sm:border sm:py-2',
                metric.money && 'border-b',
                dividerRight && 'border-r',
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
                <RollingNumber
                  value={total}
                  format={metric.money ? 'idr' : 'count'}
                  goodWhen={metric.goodWhen}
                  masked={hidden}
                />
                {metric.key === 'paid' && rate !== null && (
                  <span className="ml-1.5 text-[11px] font-normal text-muted-foreground sm:text-xs">
                    <span className="sr-only">konversi </span>
                    {rate}%
                  </span>
                )}
              </dd>
              <dd className="hidden flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums sm:flex">
                {SOURCES.map((source) => (
                  <span key={source} className="flex items-center gap-1">
                    <Swatch source={source} className="size-2" />
                    <span className="sr-only">{source}:</span>
                    {hidden && summary[source] ? (
                      <Secret />
                    ) : (
                      format(summary[source]?.[metric.key] ?? null, metric.money)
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
