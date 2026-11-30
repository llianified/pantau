import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { Swatch, Tag } from '@/components/dashboard/panel'
import { Scrambled, useScramble } from '@/components/motion/scramble'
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

const ENTER_EASE = [0.16, 1, 0.3, 1] as const

// Finished orders fade toward this floor over two hours; 0.7 keeps muted text above WCAG AA contrast on black.
const DIM_FLOOR = 0.7
const DIM_FROM_MS = 5 * 60_000
const DIM_UNTIL_MS = 2 * 60 * 60_000

function rowOpacity(order: FeedOrder, now: number) {
  if (order.status === 'aktif' || order.status === 'kode' || order.issue) return 1
  const age = now - Date.parse(order.createdAt)
  const faded = Math.min(1, Math.max(0, (age - DIM_FROM_MS) / (DIM_UNTIL_MS - DIM_FROM_MS)))
  return Math.round((1 - faded * (1 - DIM_FLOOR)) * 100) / 100
}

const orderKey = (order: FeedOrder) => `${order.source}:${order.id}`

type Arrivals = { batch: number; keys: ReadonlySet<string> }

const NO_ARRIVALS: Arrivals = { batch: 0, keys: new Set() }

/** Orders that were not in the previous snapshot. The snapshot present at mount never counts. */
function useArrivals(orders: FeedOrder[]) {
  const [snapshot, setSnapshot] = useState(orders)
  const [arrivals, setArrivals] = useState(NO_ARRIVALS)

  if (orders !== snapshot) {
    const known = new Set(snapshot.map(orderKey))
    const keys = new Set(orders.map(orderKey).filter((key) => !known.has(key)))
    setSnapshot(orders)
    setArrivals({ batch: arrivals.batch + (keys.size > 0 ? 1 : 0), keys })
  }

  return arrivals
}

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

function ArrivalGlow() {
  const fade = { delay: 1.6, duration: 2.4, ease: 'easeOut' } as const
  return (
    <>
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-foreground/10"
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={fade}
      />
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-0.5 bg-foreground"
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={fade}
      />
    </>
  )
}

function OrderRow({
  order,
  partner,
  arrived,
  opacity,
}: {
  order: FeedOrder
  partner: boolean
  arrived: boolean
  opacity: number
}) {
  const reduceMotion = useReducedMotion()
  const progress = useScramble(arrived)
  const typed = (text: string, salt: number) => <Scrambled text={text} progress={progress} salt={salt} />
  const time = formatTime(order.createdAt)

  const content = (
    <>
      {/* mobile: two stacked lines */}
      <div className="flex items-center justify-between gap-2 lg:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <Swatch source={order.source} />
          <span className="truncate font-bold">{typed(order.service, 1)}</span>
          <span className="truncate text-muted-foreground">{typed(order.country, 2)}</span>
        </span>
        <StatusCell order={order} />
      </div>
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground lg:hidden">
        <span className="flex min-w-0 gap-2 tabular-nums">
          <span>{typed(time, 3)}</span>
          <span className="truncate">{typed(order.provider, 4)}</span>
          <span className="truncate normal-case">{typed(order.phone ?? '—', 5)}</span>
        </span>
        <span className="flex shrink-0 gap-2 tabular-nums">
          <span>{formatIDR(order.price)}</span>
          {!partner && order.margin !== null && <Margin order={order} />}
        </span>
      </div>

      {/* desktop: one row per order */}
      <span className="hidden tabular-nums text-muted-foreground lg:block">{typed(time, 3)}</span>
      <span className="hidden min-w-0 items-center gap-2 lg:flex">
        <Swatch source={order.source} />
        <span className="sr-only">{order.source}</span>
        <span className="truncate font-bold">{typed(order.service, 1)}</span>
        <span className="truncate text-muted-foreground">
          {order.countryIso && <span className="mr-1 uppercase">{typed(order.countryIso, 6)}</span>}
          {typed(order.country, 2)}
        </span>
      </span>
      <span className="hidden truncate text-muted-foreground lg:block">{typed(order.provider, 4)}</span>
      <span className="hidden truncate normal-case text-muted-foreground lg:block">{typed(order.user ?? '—', 7)}</span>
      <span className="hidden truncate tabular-nums lg:block">{typed(order.phone ?? '—', 5)}</span>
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
    'flex flex-col gap-1 border-b border-dashed border-border px-3 py-2 text-xs opacity-(--row-opacity) last:border-b-0 hover:opacity-100 sm:px-4',
    partner ? PARTNER_GRID : GRID,
    order.issue && 'bg-danger/5',
  )
  const rowStyle = { '--row-opacity': opacity } as React.CSSProperties

  return (
    <motion.li
      className="relative isolate overflow-hidden"
      initial={arrived && !reduceMotion ? { height: 0 } : false}
      animate={{ height: 'auto' }}
      transition={{ duration: 0.45, ease: ENTER_EASE }}
    >
      {arrived && <ArrivalGlow />}
      {order.href ? (
        <a
          href={order.href}
          target="_blank"
          rel="noreferrer"
          title={`buka di admin ${order.source}`}
          style={rowStyle}
          className={cn(
            rowClass,
            'transition-[background-color,opacity] hover:bg-secondary focus-visible:bg-secondary focus-visible:opacity-100 focus-visible:outline-none',
          )}
        >
          {content}
        </a>
      ) : (
        <div style={rowStyle} className={cn(rowClass, 'transition-opacity')}>
          {content}
        </div>
      )}
    </motion.li>
  )
}

export function OrderList({
  orders,
  now,
  loading,
  filtered,
}: {
  orders: FeedOrder[]
  now: string
  loading: boolean
  filtered: boolean
}) {
  const partner = useIsPartner()
  const columns = partner ? PARTNER_COLUMNS : COLUMNS
  const arrivals = useArrivals(orders)
  const nowMs = Date.parse(now)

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
          <span aria-hidden="true" className="terminal-cursor ml-1" />
        </h2>
        <span className="flex items-center gap-2">
          <span aria-live="polite" className="flex">
            {arrivals.keys.size > 0 && (
              <motion.span
                key={arrivals.batch}
                className="flex"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: [0, 1, 1, 0], y: [4, 0, 0, 0] }}
                transition={{ duration: 4, times: [0, 0.08, 0.8, 1] }}
              >
                <Tag tone="info">+{arrivals.keys.size} baru</Tag>
              </motion.span>
            )}
          </span>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {loading ? 'memfilter…' : `${orders.length} terbaru`}
          </span>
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
          {orders.map((order) => {
            const key = orderKey(order)
            return (
              <OrderRow
                key={key}
                order={order}
                partner={partner}
                arrived={arrivals.keys.has(key)}
                opacity={rowOpacity(order, nowMs)}
              />
            )
          })}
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
