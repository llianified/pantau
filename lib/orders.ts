import type postgres from 'postgres'
import { config } from '@/lib/config'
import { nokoslyDb, pingDb } from '@/lib/db'
import { maskEmail, maskPhone } from '@/lib/mask'
import { type HourRow, mergeHours } from '@/lib/order-hours'
import { type CountryRow, rankCountries, rankServices, type ServiceRow } from '@/lib/order-services'
import {
  FEED_LIMIT,
  type FeedOrder,
  type FeedQuery,
  type OrderFeed,
  type OrderSource,
  isDoneStatus,
  type OrderStatus,
  type SourceSummary,
  startOfTodayInJakarta,
  type WaCodeRow,
} from '@/lib/order-types'
import { providerLabel } from '@/lib/stats'
import { rankWaCodes, WA_CODE_DIGITS } from '@/lib/wa-code'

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
  aktif: ['CREATED', 'PURCHASING', 'ACTIVE'],
  kode: ['CODE_RECEIVED'],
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
  aktif: ['creating', 'waiting'],
  kode: ['received'],
  selesai: ['done'],
  batal: ['cancelled', 'expired'],
  gagal: ['failed'],
}

// A received code counts as done (see isDoneStatus), on the feed and in every count and margin of this page.
const PING_DONE = ['COMPLETED', 'CODE_RECEIVED']
const NOKOSLY_DONE = ['done', 'received']

// Ping's completed orders count on the day they completed, code-received ones on the day the code arrived.
const pingDoneSince = (sql: Sql, start: Date) => sql`(
  (status = 'COMPLETED' and completed_at >= ${start})
  or (status = 'CODE_RECEIVED' and coalesce(
    (to_jsonb(orders) ->> 'code_received_at')::timestamptz, (to_jsonb(orders) ->> 'received_at')::timestamptz, created_at
  ) >= ${start})
)`

const NOKOSLY_ISSUE_LABEL: Record<string, string> = {
  provider_error: 'provider error',
  complaint: 'komplain',
}

// Both projects keep the latest code in orders.code ("123-456", "4829"); only its digit count is read out of it.
const codeDigits = (sql: Sql) =>
  sql`case when nullif(btrim(o.code), '') is not null then length(regexp_replace(o.code, '[^0-9]', '', 'g')) end`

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
  code_at: Date | string | null
  code_digits: number | null
  closed_at: Date | string | null
  expires_at: Date | string | null
  refunded: number | null
  cost_usd: number | null
  fx_rate: number | null
}

function toIso(value: Date | string | null) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function adminHref(source: OrderSource, id: string) {
  const base = source === 'ping' ? process.env.PING_ADMIN_URL : process.env.NOKOSLY_ADMIN_URL
  if (!base) return null
  return `${base.replace(/\/+$/, '')}/admin/orders/${encodeURIComponent(id)}`
}

function toFeedOrder(source: OrderSource, row: OrderRow, statusMap: Record<string, OrderStatus>): FeedOrder {
  const status = statusMap[row.status] ?? 'aktif'
  const margin = isDoneStatus(status) && row.cost !== null ? row.price - row.cost : null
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
    codeAt: toIso(row.code_at),
    codeDigits: row.code_digits,
    closedAt: toIso(row.closed_at),
    expiresAt: toIso(row.expires_at),
    refunded: row.refunded ?? 0,
    cost: row.cost,
    costUsd: row.cost_usd,
    fxRate: row.fx_rate,
  }
}

async function loadPingOrders(sql: Sql, query: FeedQuery) {
  const where =
    query.status === 'masalah'
      ? sql`o.needs_reconcile`
      : query.status === 'semua'
        ? sql`true`
        : sql`o.status in ${sql(PING_RAW[query.status])}`

  // Lifecycle timestamps other than completed_at are read through to_jsonb so a column Ping does not have reads as null.
  const rows = await sql<OrderRow[]>`
    select o.id, o.created_at, o.status::text as status, o.provider, o.phone,
      o.price_idr::float8 as price,
      (o.provider_cost_usd * o.fx_rate)::float8 as cost,
      o.provider_cost_usd::float8 as cost_usd, o.fx_rate::float8 as fx_rate,
      s.name as service, c.name as country, c.iso2 as country_iso, u.email,
      case when o.needs_reconcile then 'reconcile' end as issue,
      coalesce(to_jsonb(o) ->> 'code_received_at', to_jsonb(o) ->> 'received_at') as code_at,
      ${codeDigits(sql)} as code_digits,
      to_jsonb(o) ->> 'expires_at' as expires_at,
      coalesce(
        to_jsonb(o) ->> 'completed_at',
        to_jsonb(o) ->> 'cancelled_at',
        to_jsonb(o) ->> 'failed_at',
        case when o.status::text = 'EXPIRED' then to_jsonb(o) ->> 'expires_at' end
      ) as closed_at,
      coalesce((
        select sum(refund.amount) from wallet_ledger refund
        where refund.user_id = o.user_id and refund.reference_type = 'order' and refund.reference_id = o.id and refund.type = 'REFUND'
      ), 0)::float8 as refunded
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
      o.cost_raw::float8 as cost_usd, nullif(to_jsonb(o) ->> 'fx_rate', '')::float8 as fx_rate,
      s.name as service, c.name as country, c.iso as country_iso, u.email, o.issue,
      o.received_at as code_at, ${codeDigits(sql)} as code_digits, o.closed_at, to_jsonb(o) ->> 'expires_at' as expires_at,
      (case when o.refund is not null then o.price else 0 end)::float8 as refunded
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
      count(*) filter (where ${pingDoneSince(sql, start)})::int as done,
      coalesce(sum(price_idr - provider_cost_usd * fx_rate) filter (where ${pingDoneSince(sql, start)}), 0)::float8 as margin,
      count(*) filter (where status in ('CREATED', 'PURCHASING', 'ACTIVE'))::int as active,
      count(*) filter (where needs_reconcile)::int as issues
    from orders
    where created_at >= ${start}::timestamptz - interval '1 day' or needs_reconcile`
  return row
}

async function loadNokoslySummary(sql: Sql, start: Date): Promise<SourceSummary> {
  const [row] = await sql<SourceSummary[]>`
    select
      count(*) filter (where created_at >= ${start})::int as orders,
      count(*) filter (where status in ${sql(NOKOSLY_DONE)} and coalesce(closed_at, received_at, created_at) >= ${start})::int as done,
      coalesce(sum(case when refund is null then price - coalesce(cost, 0) else -coalesce(cost, 0) end)
        filter (where status in ${sql(NOKOSLY_DONE)} and coalesce(closed_at, received_at, created_at) >= ${start}), 0)::float8 as margin,
      count(*) filter (where status in ('creating', 'waiting') and created_at >= ${start}::timestamptz - interval '1 day')::int as active,
      count(*) filter (where issue is not null)::int as issues
    from orders
    where created_at >= least(${start}::timestamptz - interval '1 day', now() - make_interval(days => ${NOKOSLY_ISSUE_DAYS}))`
  return row
}

// Per service, the orders created today that have ended, and the margin of the completed ones (as in the summary).
async function loadPingServices(sql: Sql, start: Date): Promise<ServiceRow[]> {
  const rows = await sql<ServiceRow[]>`
    select s.name as service,
      count(*) filter (where o.status in ${sql(PING_DONE)})::int as done,
      count(*) filter (where o.status in ('CANCELLED', 'EXPIRED', 'FAILED_UPSTREAM'))::int as failed,
      coalesce(sum(o.price_idr - o.provider_cost_usd * o.fx_rate) filter (where o.status in ${sql(PING_DONE)}), 0)::float8 as margin
    from orders o
    left join services s on s.id = o.service_id
    where o.created_at >= ${start}
    group by 1`
  return [...rows]
}

async function loadNokoslyServices(sql: Sql, start: Date): Promise<ServiceRow[]> {
  const rows = await sql<ServiceRow[]>`
    select s.name as service,
      count(*) filter (where o.status in ${sql(NOKOSLY_DONE)})::int as done,
      count(*) filter (where o.status in ('cancelled', 'expired', 'failed'))::int as failed,
      coalesce(sum(case when o.refund is null then o.price - coalesce(o.cost, 0) else -coalesce(o.cost, 0) end) filter (where o.status in ${sql(NOKOSLY_DONE)}), 0)::float8 as margin
    from orders o
    left join services s on s.id = o.service_id
    where o.created_at >= ${start}
    group by 1`
  return [...rows]
}

// Per country, the same counts as per service.
async function loadPingCountries(sql: Sql, start: Date): Promise<CountryRow[]> {
  const rows = await sql<CountryRow[]>`
    select c.name as country, c.iso2 as iso,
      count(*) filter (where o.status in ${sql(PING_DONE)})::int as done,
      count(*) filter (where o.status in ('CANCELLED', 'EXPIRED', 'FAILED_UPSTREAM'))::int as failed,
      coalesce(sum(o.price_idr - o.provider_cost_usd * o.fx_rate) filter (where o.status in ${sql(PING_DONE)}), 0)::float8 as margin
    from orders o
    left join countries c on c.id = o.country_id
    where o.created_at >= ${start}
    group by 1, 2`
  return [...rows]
}

async function loadNokoslyCountries(sql: Sql, start: Date): Promise<CountryRow[]> {
  const rows = await sql<CountryRow[]>`
    select c.name as country, c.iso as iso,
      count(*) filter (where o.status in ${sql(NOKOSLY_DONE)})::int as done,
      count(*) filter (where o.status in ('cancelled', 'expired', 'failed'))::int as failed,
      coalesce(sum(case when o.refund is null then o.price - coalesce(o.cost, 0) else -coalesce(o.cost, 0) end) filter (where o.status in ${sql(NOKOSLY_DONE)}), 0)::float8 as margin
    from orders o
    left join countries c on c.id = o.country_id
    where o.created_at >= ${start}
    group by 1, 2`
  return [...rows]
}

// Per hour of the day in WIB, orders created today and in the same hour yesterday; "so far" stops at this time yesterday.
async function loadPingHours(sql: Sql, start: Date): Promise<HourRow[]> {
  const rows = await sql<HourRow[]>`
    select extract(hour from o.created_at::timestamptz at time zone ${config.timeZone})::int as hour,
      count(*) filter (where o.created_at >= ${start})::int as orders,
      count(*) filter (where o.created_at >= ${start} and o.status in ${sql(PING_DONE)})::int as done,
      count(*) filter (where o.created_at >= ${start} and o.status in ('CANCELLED', 'EXPIRED', 'FAILED_UPSTREAM'))::int as failed,
      count(*) filter (where o.created_at < ${start})::int as yesterday,
      count(*) filter (where o.created_at < now() - interval '1 day')::int as "yesterdaySoFar"
    from orders o
    where o.created_at >= ${start}::timestamptz - interval '1 day'
    group by 1`
  return [...rows]
}

async function loadNokoslyHours(sql: Sql, start: Date): Promise<HourRow[]> {
  const rows = await sql<HourRow[]>`
    select extract(hour from o.created_at::timestamptz at time zone ${config.timeZone})::int as hour,
      count(*) filter (where o.created_at >= ${start})::int as orders,
      count(*) filter (where o.created_at >= ${start} and o.status in ${sql(NOKOSLY_DONE)})::int as done,
      count(*) filter (where o.created_at >= ${start} and o.status in ('cancelled', 'expired', 'failed'))::int as failed,
      count(*) filter (where o.created_at < ${start})::int as yesterday,
      count(*) filter (where o.created_at < now() - interval '1 day')::int as "yesterdaySoFar"
    from orders o
    where o.created_at >= ${start}::timestamptz - interval '1 day'
    group by 1`
  return [...rows]
}

type WaCodeCount = { provider: string | null; codes: number; odd: number }

// Per provider, today's WhatsApp orders whose code is still kept, and how many of those codes were under 6 digits.
async function loadPingWaCodes(sql: Sql, start: Date): Promise<WaCodeRow[]> {
  const rows = await sql<WaCodeCount[]>`
    select o.provider,
      count(*)::int as codes,
      count(*) filter (where ${codeDigits(sql)} < ${WA_CODE_DIGITS})::int as odd
    from orders o
    join services s on s.id = o.service_id
    where o.created_at >= ${start} and s.name ilike '%whatsapp%' and nullif(btrim(o.code), '') is not null
    group by 1`
  return rows.map((row) => ({
    source: 'ping',
    provider: row.provider ? providerLabel(row.provider) : '—',
    codes: row.codes,
    odd: row.odd,
  }))
}

async function loadNokoslyWaCodes(sql: Sql, start: Date): Promise<WaCodeRow[]> {
  const rows = await sql<WaCodeCount[]>`
    select p.name as provider,
      count(*)::int as codes,
      count(*) filter (where ${codeDigits(sql)} < ${WA_CODE_DIGITS})::int as odd
    from orders o
    join services s on s.id = o.service_id
    left join providers p on p.id = o.provider_id
    where o.created_at >= ${start} and s.name ilike '%whatsapp%' and nullif(btrim(o.code), '') is not null
    group by 1`
  return rows.map((row) => ({ source: 'nokosly', provider: row.provider ?? '—', codes: row.codes, odd: row.odd }))
}

const SOURCES = {
  ping: {
    db: pingDb,
    orders: loadPingOrders,
    summary: loadPingSummary,
    services: loadPingServices,
    countries: loadPingCountries,
    hours: loadPingHours,
    waCodes: loadPingWaCodes,
    label: 'Ping',
  },
  nokosly: {
    db: nokoslyDb,
    orders: loadNokoslyOrders,
    summary: loadNokoslySummary,
    services: loadNokoslyServices,
    countries: loadNokoslyCountries,
    hours: loadNokoslyHours,
    waCodes: loadNokoslyWaCodes,
    label: 'Nokosly',
  },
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
      const { db, orders, summary, services, countries, hours, waCodes, label } = SOURCES[source]
      const wanted = query.source === 'semua' || query.source === source
      try {
        const sql = db()
        const [list, totals, serviceRows, countryRows, hourRows, waCodeRows] = await Promise.all([
          wanted ? orders(sql, query) : [],
          summary(sql, start),
          services(sql, start),
          countries(sql, start),
          hours(sql, start),
          waCodes(sql, start),
        ])
        return { source, list, totals, serviceRows, countryRows, hourRows, waCodeRows, error: null }
      } catch (error) {
        console.error(`[orders] ${source} failed:`, error)
        const message = error instanceof Error ? error.message : 'gagal'
        return {
          source,
          list: [] as FeedOrder[],
          totals: null,
          serviceRows: [] as ServiceRow[],
          countryRows: [] as CountryRow[],
          hourRows: [] as HourRow[],
          waCodeRows: [] as WaCodeRow[],
          error: `Gagal baca DB ${label}: ${message}`,
        }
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

  return {
    generatedAt: new Date().toISOString(),
    query,
    orders,
    summary,
    services: rankServices(results.flatMap((r) => r.serviceRows)),
    countries: rankCountries(results.flatMap((r) => r.countryRows)),
    ...mergeHours(results.flatMap((r) => r.hourRows)),
    waCodes: rankWaCodes(results.flatMap((r) => r.waCodeRows)),
    errors,
  }
}
