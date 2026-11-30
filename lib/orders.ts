import type postgres from 'postgres'
import { nokoslyDb, pingDb } from '@/lib/db'
import { maskEmail, maskPhone } from '@/lib/mask'
import {
  FEED_LIMIT,
  type FeedOrder,
  type FeedQuery,
  type OrderFeed,
  type OrderSource,
  type OrderStatus,
  type SourceSummary,
  startOfTodayInJakarta,
} from '@/lib/order-types'
import type { Role } from '@/lib/session'
import { providerLabel } from '@/lib/stats'

type Sql = postgres.Sql
type FilteredStatus = Exclude<FeedQuery['status'], 'semua' | 'masalah'>

// Nokosly keeps `issue` on the order after it is handled, so its "masalah" view only looks back a week.
const NOKOSLY_ISSUE_DAYS = 7

const PING_STATUS: Record<string, OrderStatus> = {
  CREATED: 'aktif',
  PURCHASING: 'aktif',
  ACTIVE: 'aktif',
  CODE_RECEIVED: 'kode',
  COMPLETED: 'selesai',
  CANCELLED: 'batal',
  EXPIRED: 'batal',
  FAILED_UPSTREAM: 'gagal',
}

const PING_RAW: Record<FilteredStatus, string[]> = {
  aktif: ['CREATED', 'PURCHASING', 'ACTIVE', 'CODE_RECEIVED'],
  selesai: ['COMPLETED'],
  batal: ['CANCELLED', 'EXPIRED'],
  gagal: ['FAILED_UPSTREAM'],
}

const NOKOSLY_STATUS: Record<string, OrderStatus> = {
  creating: 'aktif',
  waiting: 'aktif',
  received: 'kode',
  done: 'selesai',
  cancelled: 'batal',
  expired: 'batal',
  failed: 'gagal',
}

const NOKOSLY_RAW: Record<FilteredStatus, string[]> = {
  aktif: ['creating', 'waiting', 'received'],
  selesai: ['done'],
  batal: ['cancelled', 'expired'],
  gagal: ['failed'],
}

const NOKOSLY_ISSUE_LABEL: Record<string, string> = {
  provider_error: 'provider error',
  complaint: 'komplain',
}

type OrderRow = {
  id: string
  created_at: Date | string
  status: string
  provider: string | null
  phone: string | null
  price: number
  cost: number | null
  service: string | null
  country: string | null
  country_iso: string | null
  email: string | null
  issue: string | null
}

function adminHref(source: OrderSource, id: string) {
  const base = source === 'ping' ? process.env.PING_ADMIN_URL : process.env.NOKOSLY_ADMIN_URL
  if (!base) return null
  return `${base.replace(/\/+$/, '')}/admin/orders/${encodeURIComponent(id)}`
}

function toFeedOrder(source: OrderSource, row: OrderRow, statusMap: Record<string, OrderStatus>): FeedOrder {
  const status = statusMap[row.status] ?? 'aktif'
  const margin = status === 'selesai' && row.cost !== null ? row.price - row.cost : null
  return {
    id: row.id,
    source,
    createdAt: new Date(row.created_at).toISOString(),
    service: row.service ?? '—',
    country: row.country ?? '—',
    countryIso: row.country_iso,
    provider: row.provider ?? '—',
    user: maskEmail(row.email),
    phone: maskPhone(row.phone),
    price: row.price,
    margin,
    status,
    rawStatus: row.status.toLowerCase(),
    issue: row.issue,
    href: adminHref(source, row.id),
  }
}

async function loadPingOrders(sql: Sql, query: FeedQuery) {
  const where =
    query.status === 'masalah'
      ? sql`o.needs_reconcile`
      : query.status === 'semua'
        ? sql`true`
        : sql`o.status in ${sql(PING_RAW[query.status])}`

  const rows = await sql<OrderRow[]>`
    select o.id, o.created_at, o.status::text as status, o.provider, o.phone,
      o.price_idr::float8 as price,
      (o.provider_cost_usd * o.fx_rate)::float8 as cost,
      s.name as service, c.name as country, c.iso2 as country_iso, u.email,
      case when o.needs_reconcile then 'reconcile' end as issue
    from orders o
    left join services s on s.id = o.service_id
    left join countries c on c.id = o.country_id
    left join "user" u on u.id = o.user_id
    where ${where}
    order by o.created_at desc
    limit ${FEED_LIMIT}`

  return rows.map((row) => toFeedOrder('ping', { ...row, provider: row.provider && providerLabel(row.provider) }, PING_STATUS))
}

async function loadNokoslyOrders(sql: Sql, query: FeedQuery) {
  const where =
    query.status === 'masalah'
      ? sql`o.issue is not null and o.created_at >= now() - make_interval(days => ${NOKOSLY_ISSUE_DAYS})`
      : query.status === 'semua'
        ? sql`true`
        : sql`o.status in ${sql(NOKOSLY_RAW[query.status])}`

  const rows = await sql<OrderRow[]>`
    select o.id, o.created_at, o.status, p.name as provider, o.number as phone,
      o.price::float8 as price, o.cost::float8 as cost,
      s.name as service, c.name as country, c.iso as country_iso, u.email, o.issue
    from orders o
    left join services s on s.id = o.service_id
    left join countries c on c.id = o.country_id
    left join providers p on p.id = o.provider_id
    left join users u on u.id = o.user_id
    where ${where}
    order by o.created_at desc
    limit ${FEED_LIMIT}`

  return rows.map((row) =>
    toFeedOrder('nokosly', { ...row, issue: row.issue && (NOKOSLY_ISSUE_LABEL[row.issue] ?? row.issue) }, NOKOSLY_STATUS),
  )
}

async function loadPingSummary(sql: Sql, start: Date): Promise<SourceSummary> {
  const [row] = await sql<SourceSummary[]>`
    select
      count(*) filter (where created_at >= ${start})::int as orders,
      count(*) filter (where status = 'COMPLETED' and completed_at >= ${start})::int as done,
      coalesce(sum(price_idr - provider_cost_usd * fx_rate)
        filter (where status = 'COMPLETED' and completed_at >= ${start}), 0)::float8 as margin,
      count(*) filter (where status in ('CREATED', 'PURCHASING', 'ACTIVE', 'CODE_RECEIVED'))::int as active,
      count(*) filter (where needs_reconcile)::int as issues
    from orders
    where created_at >= ${start}::timestamptz - interval '1 day' or needs_reconcile`
  return row
}

async function loadNokoslySummary(sql: Sql, start: Date): Promise<SourceSummary> {
  const [row] = await sql<SourceSummary[]>`
    select
      count(*) filter (where created_at >= ${start})::int as orders,
      count(*) filter (where status = 'done' and coalesce(closed_at, received_at, created_at) >= ${start})::int as done,
      coalesce(sum(price - coalesce(cost, 0))
        filter (where status = 'done' and coalesce(closed_at, received_at, created_at) >= ${start}), 0)::float8 as margin,
      count(*) filter (where status in ('creating', 'waiting', 'received') and created_at >= ${start}::timestamptz - interval '1 day')::int as active,
      count(*) filter (where issue is not null)::int as issues
    from orders
    where created_at >= least(${start}::timestamptz - interval '1 day', now() - make_interval(days => ${NOKOSLY_ISSUE_DAYS}))`
  return row
}

const SOURCES = {
  ping: { db: pingDb, orders: loadPingOrders, summary: loadPingSummary, label: 'Ping' },
  nokosly: { db: nokoslyDb, orders: loadNokoslyOrders, summary: loadNokoslySummary, label: 'Nokosly' },
} as const

/** Orders the "masalah" filter would show, Ping and Nokosly together; null when either database could not be read. */
export async function countOrderIssues(start = startOfTodayInJakarta()): Promise<number | null> {
  try {
    const totals = await Promise.all(Object.values(SOURCES).map(({ db, summary }) => summary(db(), start)))
    return totals.reduce((sum, total) => sum + total.issues, 0)
  } catch (error) {
    console.error('[orders] issue count failed:', error)
    return null
  }
}

export async function getOrderFeed(query: FeedQuery): Promise<OrderFeed> {
  const start = startOfTodayInJakarta()
  const sources = Object.keys(SOURCES) as OrderSource[]

  const results = await Promise.all(
    sources.map(async (source) => {
      const { db, orders, summary, label } = SOURCES[source]
      const wanted = query.source === 'semua' || query.source === source
      try {
        const sql = db()
        const [list, totals] = await Promise.all([wanted ? orders(sql, query) : [], summary(sql, start)])
        return { source, list, totals, error: null }
      } catch (error) {
        console.error(`[orders] ${source} failed:`, error)
        const message = error instanceof Error ? error.message : 'gagal'
        return { source, list: [] as FeedOrder[], totals: null, error: `Gagal baca DB ${label}: ${message}` }
      }
    }),
  )

  const errors: OrderFeed['errors'] = {}
  const summary = {} as OrderFeed['summary']
  for (const result of results) {
    summary[result.source] = result.totals
    if (result.error) errors[result.source] = result.error
  }

  const orders = results
    .flatMap((r) => r.list)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, FEED_LIMIT)

  return { generatedAt: new Date().toISOString(), query, orders, summary, errors }
}

/** A partner sees what is ordered but not what the manager earns on it, nor links into the admin; margins never leave the server for them. */
export function orderFeedForViewer(feed: OrderFeed, role: Role | null): OrderFeed {
  if (role === 'owner') return feed
  return {
    ...feed,
    orders: feed.orders.map((order) => ({ ...order, margin: null, href: null })),
    summary: {
      ping: feed.summary.ping && { ...feed.summary.ping, margin: 0 },
      nokosly: feed.summary.nokosly && { ...feed.summary.nokosly, margin: 0 },
    },
  }
}
