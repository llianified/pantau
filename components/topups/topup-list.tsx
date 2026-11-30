import { Swatch, Tag } from '@/components/dashboard/panel'
import { formatIDR, formatTime } from '@/lib/format'
import { ISSUE_TONE, TOPUP_STATUS_TONE } from '@/lib/status-tones'
import type { FeedTopup } from '@/lib/topup-types'
import { cn } from '@/lib/utils'

const GRID =
  'lg:grid lg:grid-cols-[4.5rem_minmax(0,1.3fr)_minmax(0,1fr)_7rem_7rem_5.5rem_8rem] lg:items-center lg:gap-3 xl:grid-cols-[4.5rem_minmax(0,1.3fr)_minmax(0,1fr)_7.5rem_7.5rem_6rem_14rem]'

const COLUMNS = ['waktu', 'user', 'referensi', 'dibayar', 'saldo masuk', 'bonus', 'status']

function Bonus({ topup }: { topup: FeedTopup }) {
  if (!topup.bonus) return <span className="text-muted-foreground">—</span>
  return <span>{formatIDR(topup.bonus, { sign: true })}</span>
}

function StatusCell({ topup }: { topup: FeedTopup }) {
  return (
    <span className="flex items-center justify-end gap-1">
      {topup.issue && (
        <Tag tone={ISSUE_TONE}>
          !<span className="sr-only">masalah:</span>
          <span className="hidden xl:inline">{topup.issue}</span>
        </Tag>
      )}
      {topup.settledBy === 'manual' && (
        <Tag>
          <span className="sr-only">dilunasi </span>manual
        </Tag>
      )}
      <Tag tone={TOPUP_STATUS_TONE[topup.status]} pulse={topup.status === 'menunggu'}>
        {topup.status}
      </Tag>
    </span>
  )
}

function TopupRow({ topup }: { topup: FeedTopup }) {
  const content = (
    <>
      {/* mobile: two stacked lines */}
      <div className="flex items-center justify-between gap-2 lg:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <Swatch source={topup.source} />
          <span className="truncate font-bold tabular-nums">{formatIDR(topup.paid)}</span>
          <span className="truncate normal-case text-muted-foreground">{topup.user ?? '—'}</span>
        </span>
        <StatusCell topup={topup} />
      </div>
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground lg:hidden">
        <span className="flex min-w-0 gap-2 tabular-nums">
          <span>{formatTime(topup.createdAt)}</span>
          <span className="truncate">{topup.reference}</span>
        </span>
        <span className="flex shrink-0 gap-2 tabular-nums">
          <span>
            <span className="sr-only">saldo masuk </span>
            {formatIDR(topup.credited)}
          </span>
          {!!topup.bonus && <Bonus topup={topup} />}
        </span>
      </div>

      {/* desktop: one row per top-up */}
      <span className="hidden tabular-nums text-muted-foreground lg:block">{formatTime(topup.createdAt)}</span>
      <span className="hidden min-w-0 items-center gap-2 lg:flex">
        <Swatch source={topup.source} />
        <span className="sr-only">{topup.source}</span>
        <span className="truncate normal-case">{topup.user ?? '—'}</span>
      </span>
      <span className="hidden truncate tabular-nums text-muted-foreground lg:block">{topup.reference}</span>
      <span className="hidden text-right font-bold tabular-nums lg:block">{formatIDR(topup.paid)}</span>
      <span className="hidden text-right tabular-nums lg:block">{formatIDR(topup.credited)}</span>
      <span className="hidden text-right tabular-nums lg:block">
        <Bonus topup={topup} />
      </span>
      <span className="hidden lg:block">
        <StatusCell topup={topup} />
      </span>
    </>
  )

  const rowClass = cn(
    'flex flex-col gap-1 border-b border-dashed border-border px-3 py-2 text-xs last:border-b-0 sm:px-4',
    GRID,
    topup.issue && 'bg-danger/5',
  )

  return (
    <li>
      {topup.href ? (
        <a
          href={topup.href}
          target="_blank"
          rel="noreferrer"
          title={`buka di admin ${topup.source}`}
          className={cn(
            rowClass,
            'transition-colors hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none',
          )}
        >
          {content}
        </a>
      ) : (
        <div className={rowClass}>{content}</div>
      )}
    </li>
  )
}

export function TopupList({ topups, loading, filtered }: { topups: FeedTopup[]; loading: boolean; filtered: boolean }) {
  return (
    <section
      aria-labelledby="feed-title"
      aria-busy={loading}
      className="flex min-h-0 flex-1 flex-col border border-border"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-dashed border-border px-3 py-2 sm:px-4">
        <h2 id="feed-title" className="text-xs font-bold">
          <span aria-hidden="true" className="text-muted-foreground">
            {'> '}
          </span>
          feed topup
        </h2>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {loading ? 'memfilter…' : `${topups.length} terbaru`}
        </span>
      </div>

      <div
        aria-hidden="true"
        className={cn(
          'hidden shrink-0 border-b border-border px-3 py-1.5 text-[11px] text-muted-foreground sm:px-4',
          GRID,
        )}
      >
        {COLUMNS.map((column, index) => (
          <span key={column} className={cn(index >= 3 && 'text-right')}>
            {column}
          </span>
        ))}
      </div>

      {topups.length > 0 ? (
        <ul className={cn('relative min-h-0 flex-1 overflow-y-auto overscroll-contain', loading && 'opacity-50')}>
          {topups.map((topup) => (
            <TopupRow key={`${topup.source}:${topup.id}`} topup={topup} />
          ))}
        </ul>
      ) : (
        <p className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground text-pretty">
          <span aria-hidden="true">{'> '}</span>
          {filtered ? 'tidak ada topup untuk filter ini' : 'belum ada topup'}
        </p>
      )}
    </section>
  )
}
