import type postgres from 'postgres'
import { nokoslyDb, pingDb } from '@/lib/db'
import { maskEmail } from '@/lib/mask'
import { type OrderSource, startOfTodayInJakarta } from '@/lib/order-types'
import {
  type FeedTopup,
  TOPUP_ISSUE_DAYS,
  TOPUP_LIMIT,
  type TopupFeed,
  type TopupQuery,
  type TopupStatus,
  type TopupSummary,
} from '@/lib/topup-types'

type Sql = postgres.Sql
type FilteredStatus = Exclude<TopupQuery['status'], 'semua' | 'masalah'>

const PING_STATUS: Record<string, TopupStatus> = {
  CREATING: 'menunggu',
  PENDING: 'menunggu',
  PAID: 'lunas',
  EXPIRED: 'batal',
  FAILED: 'gagal',
}

const NOKOSLY_STATUS: Record<string, TopupStatus> = {
  pending: 'menunggu',
  paid: 'lunas',
  expired: 'batal',
  failed: 'gagal',
}

const NOKOSLY_RAW: Record<FilteredStatus, string> = {
  menunggu: 'pending',
  lunas: 'paid',
  batal: 'expired',
  gagal: 'failed',
}

const NOKOSLY_ISSUE_LABEL: Record<string, string> = {
  unmatched: 'tidak cocok',
}

type TopupRow = {
  id: string
  created_at: Date | string
  paid_at: Date | string | null
  status: string
  superseded: boolean
  reference: string
  paid_amount: number
  credited: number
  bonus: number | null
  email: string | null
  settled_by: string | null
  issue: string | null
}

const ADMIN_PATH: Record<OrderSource, string> = {
  ping: '/admin/payments/',
  nokosly: '/admin/topups/',
}

function adminHref(source: OrderSource, id: string) {
  const base = source === 'ping' ? process.env.PING_ADMIN_URL : process.env.NOKOSLY_ADMIN_URL
  if (!base) return null
  return `${base.replace(/\/+$/, '')}${ADMIN_PATH[source]}${encodeURIComponent(id)}`
}

function toFeedTopup(source: OrderSource, row: TopupRow, statusMap: Record<string, TopupStatus>): FeedTopup {
  // A replaced QRIS keeps its PENDING status in Ping, but it can no longer be paid into the active slot.
  const status = row.superseded && statusMap[row.status] === 'menunggu' ? 'batal' : (statusMap[row.status] ?? 'menunggu')
  return {
    id: row.id,
    source,
    createdAt: new Date(row.created_at).toISOString(),
    paidAt: row.paid_at ? new Date(row.paid_at).toISOString() : null,
    user: maskEmail(row.email),
    reference: row.reference,
    paid: row.paid_amount,
    credited: row.credited,
    bonus: row.bonus,
    status,
    rawStatus: row.superseded ? 'superseded' : row.status.toLowerCase(),
    settledBy: row.settled_by,
    issue: row.issue,
    href: adminHref(source, row.id),
  }
}

// A late payment on a closed QRIS that no admin has reviewed yet, or a payment held for review.
function pingIssue(sql: Sql) {
  return sql`(p.review_reason is not null or (
    exists (select 1 from payment_observations ob where ob.payment_id = p.id)
    and not exists (select 1 from payment_credit_reviews cr where cr.payment_id = p.id)))`
}

function pingStatusWhere(sql: Sql, status: FilteredStatus) {
  switch (status) {
    case 'menunggu':
      return sql`p.status in ('CREATING', 'PENDING') and p.superseded_at is null`
    case 'lunas':
      return sql`p.status = 'PAID'`
    case 'batal':
      return sql`(p.status = 'EXPIRED' or (p.status in ('CREATING', 'PENDING') and p.superseded_at is not null))`
    case 'gagal':
      return sql`p.status = 'FAILED'`
  }
}

async function loadPingTopups(sql: Sql, query: TopupQuery) {
  const where =
    query.status === 'masalah'
      ? sql`p.created_at >= now() - make_interval(days => ${TOPUP_ISSUE_DAYS}) and ${pingIssue(sql)}`
      : query.status === 'semua'
        ? sql`true`
        : pingStatusWhere(sql, query.status)

  const rows = await sql<TopupRow[]>`
    select p.id, p.created_at, p.paid_at, p.status::text as status,
      (p.superseded_at is not null) as superseded,
      p.order_reference as reference,
      coalesce(p.total_amount, p.requested_amount)::float8 as paid_amount,
      p.requested_amount::float8 as credited,
      p.bonus_amount::float8 as bonus,
      u.email, null::text as settled_by,
      case
        when p.review_reason is not null then 'review'
        when ${pingIssue(sql)} then 'bayar telat'
      end as issue
    from payments p
    left join "user" u on u.id = p.user_id
    where ${where}
    order by p.created_at desc
    limit ${TOPUP_LIMIT}`

  return rows.map((row) => toFeedTopup('ping', row, PING_STATUS))
}

async function loadNokoslyTopups(sql: Sql, query: TopupQuery) {
  const where =
    query.status === 'masalah'
      ? sql`t.issue is not null and t.created_at >= now() - make_interval(days => ${TOPUP_ISSUE_DAYS})`
      : query.status === 'semua'
        ? sql`true`
        : sql`t.status = ${NOKOSLY_RAW[query.status]}`

  const rows = await sql<TopupRow[]>`
    select t.id, t.created_at, t.paid_at, t.status, false as superseded, t.reference,
      t.pay_amount::float8 as paid_amount, t.amount::float8 as credited, null::float8 as bonus,
      u.email, t.settled_by, t.issue
    from topups t
    left join users u on u.id = t.user_id
    where ${where}
    order by t.created_at desc
    limit ${TOPUP_LIMIT}`

  return rows.map((row) =>
    toFeedTopup('nokosly', { ...row, issue: row.issue && (NOKOSLY_ISSUE_LABEL[row.issue] ?? row.issue) }, NOKOSLY_STATUS),
  )
}

async function loadPingSummary(sql: Sql, start: Date): Promise<TopupSummary> {
  const [row] = await sql<TopupSummary[]>`
    select
      count(*) filter (where p.created_at >= ${start})::int as created,
      count(*) filter (where p.status = 'PAID' and p.paid_at >= ${start})::int as paid,
      coalesce(sum(coalesce(p.total_amount, p.requested_amount))
        filter (where p.status = 'PAID' and p.paid_at >= ${start}), 0)::float8 as amount,
      coalesce(sum(p.bonus_amount) filter (where p.status = 'PAID' and p.paid_at >= ${start}), 0)::float8 as bonus,
      count(*) filter (where p.status in ('CREATING', 'PENDING') and p.superseded_at is null)::int as pending,
      count(*) filter (where p.created_at >= now() - make_interval(days => ${TOPUP_ISSUE_DAYS}) and ${pingIssue(sql)})::int as issues
    from payments p
    where p.created_at >= least(${start}::timestamptz - interval '1 day', now() - make_interval(days => ${TOPUP_ISSUE_DAYS}))
      or (p.status in ('CREATING', 'PENDING') and p.superseded_at is null)`
  return row
}

async function loadNokoslySummary(sql: Sql, start: Date): Promise<TopupSummary> {
  const [row] = await sql<TopupSummary[]>`
    select
      count(*) filter (where created_at >= ${start})::int as created,
      count(*) filter (where status = 'paid' and paid_at >= ${start})::int as paid,
      coalesce(sum(pay_amount) filter (where status = 'paid' and paid_at >= ${start}), 0)::float8 as amount,
      null::float8 as bonus,
      count(*) filter (where status = 'pending')::int as pending,
      count(*) filter (where issue is not null and created_at >= now() - make_interval(days => ${TOPUP_ISSUE_DAYS}))::int as issues
    from topups
    where created_at >= least(${start}::timestamptz - interval '1 day', now() - make_interval(days => ${TOPUP_ISSUE_DAYS}))
      or status = 'pending'`
  return row
}

const SOURCES = {
  ping: { db: pingDb, topups: loadPingTopups, summary: loadPingSummary, label: 'Ping' },
  nokosly: { db: nokoslyDb, topups: loadNokoslyTopups, summary: loadNokoslySummary, label: 'Nokosly' },
} as const

/** Topups the "masalah" filter would show, Ping and Nokosly together; null when either database could not be read. */
export async function countTopupIssues(start = startOfTodayInJakarta()): Promise<number | null> {
  try {
    const totals = await Promise.all(Object.values(SOURCES).map(({ db, summary }) => summary(db(), start)))
    return totals.reduce((sum, total) => sum + total.issues, 0)
  } catch (error) {
    console.error('[topups] issue count failed:', error)
    return null
  }
}

export async function getTopupFeed(query: TopupQuery): Promise<TopupFeed> {
  const start = startOfTodayInJakarta()
  const sources = Object.keys(SOURCES) as OrderSource[]

  const results = await Promise.all(
    sources.map(async (source) => {
      const { db, topups, summary, label } = SOURCES[source]
      const wanted = query.source === 'semua' || query.source === source
      try {
        const sql = db()
        const [list, totals] = await Promise.all([wanted ? topups(sql, query) : [], summary(sql, start)])
        return { source, list, totals, error: null }
      } catch (error) {
        console.error(`[topups] ${source} failed:`, error)
        const message = error instanceof Error ? error.message : 'gagal'
        return { source, list: [] as FeedTopup[], totals: null, error: `Gagal baca DB ${label}: ${message}` }
      }
    }),
  )

  const errors: TopupFeed['errors'] = {}
  const summary = {} as TopupFeed['summary']
  for (const result of results) {
    summary[result.source] = result.totals
    if (result.error) errors[result.source] = result.error
  }

  const topups = results
    .flatMap((r) => r.list)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, TOPUP_LIMIT)

  return { generatedAt: new Date().toISOString(), query, topups, summary, errors }
}
