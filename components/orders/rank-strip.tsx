'use client'

import { FadeScroller } from '@/components/fade-scroller'
import { RollingNumber } from '@/components/motion/rolling-number'
import { cn } from '@/lib/utils'

export const SEGMENTED = 'bg-[repeating-linear-gradient(90deg,currentColor_0_3px,transparent_3px_5px)]'

export type RankItem = {
  key: string
  name: string
  /** Short code shown before the name, like a country's ISO code. */
  tag?: string | null
  done: number
  failed: number
  margin: number
  lowSuccess: boolean
}

function successPercent(item: RankItem) {
  const ended = item.done + item.failed
  return ended > 0 ? Math.round((item.done / ended) * 100) : null
}

function RankCell({ item, rank, topMargin }: { item: RankItem; rank: number; topMargin: number }) {
  const percent = successPercent(item)
  const share = topMargin > 0 ? Math.max(4, Math.round((item.margin / topMargin) * 100)) : 0
  const leader = rank === 1

  return (
    <li
      className={cn(
        'flex h-full w-40 shrink-0 snap-start flex-col justify-between gap-1 px-2.5 py-2 lg:w-auto',
        item.lowSuccess ? 'bg-danger/5' : leader && 'bg-warning/5',
      )}
    >
      <div className="flex items-center gap-2 text-xs">
        <span
          className={cn(
            'shrink-0 px-1 font-bold tabular-nums',
            leader ? 'bg-warning text-background' : 'bg-muted-foreground/20 text-foreground',
          )}
        >
          <span className="sr-only">peringkat </span>
          {String(rank).padStart(2, '0')}
        </span>
        <span className="min-w-0 flex-1 truncate lowercase">
          {item.tag && <span className="mr-1 text-muted-foreground uppercase">{item.tag}</span>}
          <span className="font-bold">{item.name}</span>
        </span>
        {percent !== null && (
          <span
            className={cn('shrink-0 tabular-nums', item.lowSuccess ? 'font-bold text-danger' : 'text-muted-foreground')}
          >
            {item.lowSuccess && <span aria-hidden="true">{'! '}</span>}
            {percent}%<span className="sr-only"> sukses{item.lowSuccess && ', rendah'}</span>
          </span>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <span className="font-sans truncate text-base font-bold tabular-nums sm:text-lg">
          <span className="sr-only">margin </span>
          <RollingNumber value={item.margin} format="idr" goodWhen="up" />
        </span>
        <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
          ×{item.done.toLocaleString('id-ID')}
          <span className="sr-only"> order selesai</span>
        </span>
      </div>

      <div aria-hidden="true" className={cn('h-1.5 w-full shrink-0 text-muted-foreground/20', SEGMENTED)}>
        <div
          className={cn(
            'h-full transition-[width] duration-700 ease-out motion-reduce:transition-none',
            SEGMENTED,
            item.lowSuccess ? 'text-danger' : leader ? 'text-warning' : 'text-success',
          )}
          style={{ width: `${share}%` }}
        />
      </div>
    </li>
  )
}

/** Ranked cells divided inside their box; each bar shows that margin against the leader's. */
export function RankStrip({ items, label, empty }: { items: RankItem[]; label: string; empty: string }) {
  if (items.length === 0) {
    return (
      <p className="flex h-full items-center px-2.5 text-xs text-muted-foreground">
        <span aria-hidden="true">{'// '}</span>
        {empty}
      </p>
    )
  }

  const topMargin = items[0]?.margin ?? 0
  return (
    <FadeScroller className="h-full snap-x snap-mandatory">
      <ol
        aria-label={label}
        className="flex h-full w-max divide-x divide-dashed divide-border lg:grid lg:w-full lg:grid-cols-5"
      >
        {items.map((item, index) => (
          <RankCell key={item.key} item={item} rank={index + 1} topMargin={topMargin} />
        ))}
      </ol>
    </FadeScroller>
  )
}
