import { Swatch, toneDotClass } from '@/components/dashboard/panel'
import { FadeScroller } from '@/components/fade-scroller'
import {
  type FeedQuery,
  type OrderFeed,
  type OrderSource,
  SOURCE_FILTERS,
  STATUS_FILTERS,
  type StatusFilter,
} from '@/lib/order-types'
import { ISSUE_TONE, ORDER_STATUS_TONE } from '@/lib/status-tones'
import { cn } from '@/lib/utils'

const filterTone: Partial<Record<StatusFilter, keyof typeof toneDotClass>> = {
  aktif: ORDER_STATUS_TONE.aktif,
  selesai: ORDER_STATUS_TONE.selesai,
  batal: ORDER_STATUS_TONE.batal,
  gagal: ORDER_STATUS_TONE.gagal,
  masalah: ISSUE_TONE,
}

const chipClass =
  'flex h-8 shrink-0 items-center gap-1.5 border px-2.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-offset-1 focus-visible:ring-offset-background'

function count(summary: OrderFeed['summary'], key: 'active' | 'issues') {
  return (summary.ping?.[key] ?? 0) + (summary.nokosly?.[key] ?? 0)
}

export function OrderFilters({
  query,
  onChange,
  summary,
}: {
  query: FeedQuery
  onChange: (query: FeedQuery) => void
  summary: OrderFeed['summary']
}) {
  const badges: Partial<Record<StatusFilter, number>> = {
    aktif: count(summary, 'active'),
    masalah: count(summary, 'issues'),
  }

  return (
    <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <FadeScroller role="group" aria-label="Filter status" className="flex min-w-0 gap-1.5">
        {STATUS_FILTERS.map((status) => {
          const selected = query.status === status
          const badge = badges[status]
          const alert = status === 'masalah' && (badge ?? 0) > 0
          const tone = filterTone[status]
          return (
            <button
              key={status}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange({ ...query, status })}
              className={cn(
                chipClass,
                selected
                  ? alert
                    ? 'border-danger bg-danger font-bold text-background'
                    : 'border-foreground bg-foreground font-bold text-background'
                  : alert
                    ? 'border-danger/70 text-danger hover:bg-danger/10'
                    : 'border-border text-muted-foreground hover:border-foreground hover:text-foreground',
              )}
            >
              {tone && !(selected && alert) && (
                <span aria-hidden="true" className={cn('size-2 shrink-0', toneDotClass[tone])} />
              )}
              {status}
              {badge !== undefined && badge > 0 && <span className="tabular-nums opacity-80">{badge}</span>}
            </button>
          )
        })}
      </FadeScroller>

      <div role="group" aria-label="Filter sumber" className="flex shrink-0 border border-border">
        {SOURCE_FILTERS.map((source) => {
          const selected = query.source === source
          return (
            <button
              key={source}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange({ ...query, source })}
              className={cn(
                'flex h-8 flex-1 items-center justify-center gap-1.5 border-r border-border px-3 text-xs last:border-r-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-inset sm:flex-none',
                selected ? 'bg-foreground font-bold text-background' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {source !== 'semua' && (
                <Swatch
                  source={source as OrderSource}
                  className={cn('size-2', selected && (source === 'ping' ? 'bg-background' : 'border-background'))}
                />
              )}
              {source}
            </button>
          )
        })}
      </div>
    </div>
  )
}
