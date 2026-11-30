import { Swatch, Tag } from '@/components/dashboard/panel'
import { useIsPartner } from '@/components/viewer-context'
import { formatIDR, formatTime } from '@/lib/format'
import type { FeedOrder } from '@/lib/order-types'
import { ISSUE_TONE, ORDER_STATUS_TONE } from '@/lib/status-tones'
import { cn } from '@/lib/utils'

const GRID =
  'lg:grid lg:grid-cols-[4.5rem_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.1fr)_6rem_6.5rem_7rem] lg:items-center lg:gap-3 xl:grid-cols-[4.5rem_minmax(0,1.5fr)_minmax(0,0.8fr)_minmax(0,1.1fr)_minmax(0,1fr)_6rem_6.5rem_13.5rem]'

/** Same grid without the margin column, for partners who never receive margins. */
const PARTNER_GRID =
  'lg:grid lg:grid-cols-[4.5rem_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.1fr)_6rem_7rem] lg:items-center lg:gap-3 xl:grid-cols-[4.5rem_minmax(0,1.5fr)_minmax(0,0.8fr)_minmax(0,1.1fr)_minmax(0,1fr)_6rem_13.5rem]'

const COLUMNS = ['waktu', 'layanan · negara', 'provider', 'user', 'nomor', 'harga', 'margin', 'status']
const PARTNER_COLUMNS = COLUMNS.filter((column) => column !== 'margin')

function Margin({ order }: { order: FeedOrder }) {
  if (order.margin === null) return <span className="text-muted-foreground">—</span>
  return (
    <span className={cn(order.margin < 0 && 'text-danger')}>{formatIDR(order.margin, { sign: true })}</span>
  )
}

function StatusCell({ order }: { order: FeedOrder }) {
  return (
    <span className="flex items-center justify-end gap-1">
      {order.issue && (
        <Tag tone={ISSUE_TONE}>
          !<span className="sr-only">masalah:</span>
          <span className="hidden xl:inline">{order.issue}</span>
        </Tag>
      )}
      <Tag tone={ORDER_STATUS_TONE[order.status]} pulse={order.status === 'aktif'}>
        {order.status}
      </Tag>
    </span>
  )
}

function OrderRow({ order, partner }: { order: FeedOrder; partner: boolean }) {
  const content = (
    <>
      {/* mobile: two stacked lines */}
      <div className="flex items-center justify-between gap-2 lg:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <Swatch source={order.source} />
          <span className="truncate font-bold">{order.service}</span>
          <span className="truncate text-muted-foreground">{order.country}</span>
        </span>
        <StatusCell order={order} />
      </div>
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground lg:hidden">
        <span className="flex min-w-0 gap-2 tabular-nums">
          <span>{formatTime(order.createdAt)}</span>
          <span className="truncate">{order.provider}</span>
          <span className="truncate normal-case">{order.phone ?? '—'}</span>
        </span>
        <span className="flex shrink-0 gap-2 tabular-nums">
          <span>{formatIDR(order.price)}</span>
          {!partner && <Margin order={order} />}
        </span>
      </div>

      {/* desktop: one row per order */}
      <span className="hidden tabular-nums text-muted-foreground lg:block">{formatTime(order.createdAt)}</span>
      <span className="hidden min-w-0 items-center gap-2 lg:flex">
        <Swatch source={order.source} />
        <span className="sr-only">{order.source}</span>
        <span className="truncate font-bold">{order.service}</span>
        <span className="truncate text-muted-foreground">
          {order.countryIso && <span className="mr-1 uppercase">{order.countryIso}</span>}
          {order.country}
        </span>
      </span>
      <span className="hidden truncate text-muted-foreground lg:block">{order.provider}</span>
      <span className="hidden truncate normal-case text-muted-foreground lg:block">{order.user ?? '—'}</span>
      <span className="hidden truncate tabular-nums lg:block">{order.phone ?? '—'}</span>
      <span className="hidden text-right tabular-nums lg:block">{formatIDR(order.price)}</span>
      {!partner && (
        <span className="hidden text-right tabular-nums lg:block">
          <Margin order={order} />
        </span>
      )}
      <span className="hidden lg:block">
        <StatusCell order={order} />
      </span>
    </>
  )

  const rowClass = cn(
    'flex flex-col gap-1 border-b border-dashed border-border px-3 py-2 text-xs last:border-b-0 sm:px-4',
    partner ? PARTNER_GRID : GRID,
    order.issue && 'bg-danger/5',
  )

  return (
    <li>
      {order.href ? (
        <a
          href={order.href}
          target="_blank"
          rel="noreferrer"
          title={`buka di admin ${order.source}`}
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

export function OrderList({ orders, loading, filtered }: { orders: FeedOrder[]; loading: boolean; filtered: boolean }) {
  const partner = useIsPartner()
  const columns = partner ? PARTNER_COLUMNS : COLUMNS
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
          feed order
        </h2>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {loading ? 'memfilter…' : `${orders.length} terbaru`}
        </span>
      </div>

      <div
        aria-hidden="true"
        className={cn(
          'hidden shrink-0 border-b border-border px-3 py-1.5 text-[11px] text-muted-foreground sm:px-4',
          partner ? PARTNER_GRID : GRID,
        )}
      >
        {columns.map((column, index) => (
          <span key={column} className={cn(index >= 5 && 'text-right')}>
            {column}
          </span>
        ))}
      </div>

      {orders.length > 0 ? (
        <ul className={cn('relative min-h-0 flex-1 overflow-y-auto overscroll-contain', loading && 'opacity-50')}>
          {orders.map((order) => (
            <OrderRow key={`${order.source}:${order.id}`} order={order} partner={partner} />
          ))}
        </ul>
      ) : (
        <p className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground text-pretty">
          <span aria-hidden="true">{'> '}</span>
          {filtered ? 'tidak ada order untuk filter ini' : 'belum ada order'}
        </p>
      )}
    </section>
  )
}
