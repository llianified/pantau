import type postgres from 'postgres'
import { config } from '@/lib/config'
import { nokoslyDb, pingDb } from '@/lib/db'
import { bonusLines, bonusTotals, combineFinance, type LedgerBonusRow } from '@/lib/finance-calc'
import {
  FINANCE_PERIODS,
  FINANCE_VIEWS,
  type Finance,
  type FinanceDay,
  type FinancePeriod,
  type FinancePeriodId,
  type FinanceSource,
} from '@/lib/finance-types'
import { addDays } from '@/lib/format'
import { startOfTodayInJakarta } from '@/lib/order-types'
import { PARTNER_HISTORY_DAYS } from '@/lib/partner-access'
import { NOKOSLY_NOT_BONUS, nokoslyTopupKept, pingBonusEntries, pingTopupKept } from '@/lib/queries.mjs'
import type { Role } from '@/lib/session'

const DAY_MS = 86_400_000
const DAILY_DAYS = 30

type SalesRow = { id: FinancePeriodId; orders: number; revenue: number; cost: number }
type TopupRow = {
  id: FinancePeriodId
  paid: number
  paid_amount: number
  expired: number
  failed: number
  replaced: number
  pending: number
  kept: number
  estimated: number
}
type BonusRow = LedgerBonusRow & { id: FinancePeriodId }
type DailySalesRow = { day: string; orders: number; revenue: number; cost: number }
type DailyTopupRow = { day: string; paid: number; amount: number; kept: number }
type DailyBonusRow = LedgerBonusRow & { day: string }

type SourceRows = {
  sales: SalesRow[]
  topups: TopupRow[]
  bonus: BonusRow[]
  vouchersAvailable: number | null
  dailySales: DailySalesRow[]
  dailyTopups: DailyTopupRow[]
  dailyBonus: DailyBonusRow[]
}

type Since = { hariIni: Date; tujuh: Date; tigaPuluh: Date; semua: Date }

function jakartaDay(now: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now)
}

function periodsCte(sql: postgres.Sql, since: Since) {
  return sql`with p(id, since) as (values
    ('hari-ini', ${since.hariIni}::timestamptz), ('7-hari', ${since.tujuh}::timestamptz), ('30-hari', ${since.tigaPuluh}::timestamptz),
    ('semua', ${since.semua}::timestamptz))`
}

// Ping orders without a recorded provider cost or rate have no known margin, so they stay out of the sales, as on the hub.
async function loadPingRows(sql: postgres.Sql, since: Since): Promise<SourceRows> {
  const periods = periodsCte(sql, since)
  const kept = pingTopupKept(sql, config.cashiFeeRate)
  const [sales, topups, bonus, vouchers, dailySales, dailyTopups, dailyBonus] = await Promise.all([
    sql<SalesRow[]>`${periods}
      select p.id, count(o.id)::int as orders,
        coalesce(sum(o.price_idr), 0)::float8 as revenue,
        coalesce(sum(o.provider_cost_usd * o.fx_rate), 0)::float8 as cost
      from p left join orders o on o.status = 'COMPLETED' and o.provider_cost_usd is not null and o.fx_rate is not null
        and o.completed_at >= p.since
      group by p.id`,
    sql<TopupRow[]>`${periods}
      select p.id,
        count(pay.id) filter (where pay.status = 'PAID')::int as paid,
        coalesce(sum(coalesce(pay.total_amount, pay.requested_amount)) filter (where pay.status = 'PAID'), 0)::float8 as paid_amount,
        count(pay.id) filter (where pay.status = 'EXPIRED' and pay.superseded_at is null)::int as expired,
        count(pay.id) filter (where pay.status = 'FAILED')::int as failed,
        count(pay.id) filter (where pay.status <> 'PAID' and pay.superseded_at is not null)::int as replaced,
        count(pay.id) filter (where pay.status in ('CREATING', 'PENDING') and pay.superseded_at is null)::int as pending,
        coalesce(sum(${kept}) filter (where pay.status = 'PAID'), 0)::float8 as kept,
        count(pay.id) filter (where pay.status = 'PAID' and pay.provider_fee_amount is null and pay.provider = 'cashi')::int as estimated
      from p left join payments pay on pay.created_at >= p.since
      group by p.id`,
    sql<BonusRow[]>`${periods}
      select p.id, l.type::text as type, l.reference_type as ref, count(*)::int as count, coalesce(sum(l.amount), 0)::float8 as amount
      from p join wallet_ledger l on ${pingBonusEntries(sql, 'l')} and l.created_at >= p.since
      group by p.id, l.type, l.reference_type`,
    sql<{ available: number }[]>`
      select count(*)::int as available from mission_vouchers
      where status = 'AVAILABLE' and (expires_at is null or expires_at > now())`,
    sql<DailySalesRow[]>`
      select to_char((completed_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day, count(*)::int as orders,
        coalesce(sum(price_idr), 0)::float8 as revenue,
        coalesce(sum(provider_cost_usd * fx_rate), 0)::float8 as cost
      from orders
      where status = 'COMPLETED' and provider_cost_usd is not null and fx_rate is not null and completed_at >= ${since.tigaPuluh}
      group by 1`,
    sql<DailyTopupRow[]>`
      select to_char((created_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day, count(*)::int as paid,
        coalesce(sum(coalesce(total_amount, requested_amount)), 0)::float8 as amount,
        coalesce(sum(${kept}), 0)::float8 as kept
      from payments where status = 'PAID' and created_at >= ${since.tigaPuluh}
      group by 1`,
    sql<DailyBonusRow[]>`
      select to_char((created_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        type::text as type, reference_type as ref, count(*)::int as count, coalesce(sum(amount), 0)::float8 as amount
      from wallet_ledger where ${pingBonusEntries(sql)} and created_at >= ${since.tigaPuluh}
      group by 1, 2, 3`,
  ])
  return { sales, topups, bonus, vouchersAvailable: vouchers[0]?.available ?? 0, dailySales, dailyTopups, dailyBonus }
}

// A `done` Nokosly order refunded by hand gave its price back, so it adds its cost and no revenue. Bonus is every ledger
// credit outside orders, refunds and topups, labelled by its kind. Nokosly has no vouchers and never replaces a QRIS.
async function loadNokoslyRows(sql: postgres.Sql, since: Since): Promise<SourceRows> {
  const periods = periodsCte(sql, since)
  const kept = nokoslyTopupKept(sql, config.cashiFeeRate)
  const closedAt = sql`coalesce(o.closed_at, o.received_at, o.created_at)`
  const [sales, topups, bonus, dailySales, dailyTopups, dailyBonus] = await Promise.all([
    sql<SalesRow[]>`${periods}
      select p.id, count(o.id)::int as orders,
        coalesce(sum(case when o.refund is null then o.price else 0 end), 0)::float8 as revenue,
        coalesce(sum(coalesce(o.cost, 0)), 0)::float8 as cost
      from p left join orders o on o.status = 'done' and ${closedAt} >= p.since
      group by p.id`,
    sql<TopupRow[]>`${periods}
      select p.id,
        count(t.id) filter (where t.status = 'paid')::int as paid,
        coalesce(sum(t.pay_amount) filter (where t.status = 'paid'), 0)::float8 as paid_amount,
        count(t.id) filter (where t.status = 'expired')::int as expired,
        count(t.id) filter (where t.status = 'failed')::int as failed,
        0 as replaced,
        count(t.id) filter (where t.status = 'pending')::int as pending,
        coalesce(sum(${kept}) filter (where t.status = 'paid'), 0)::float8 as kept,
        count(t.id) filter (where t.status = 'paid' and t.gateway_fee is null and t.gateway = 'cashi')::int as estimated
      from p left join topups t on t.created_at >= p.since
      group by p.id`,
    sql<BonusRow[]>`${periods}
      select p.id, 'ADJUSTMENT' as type, l.kind::text as ref, count(*)::int as count, coalesce(sum(l.amount), 0)::float8 as amount
      from p join ledger_entries l on l.kind::text not in ${sql(NOKOSLY_NOT_BONUS)} and l.created_at >= p.since
      group by p.id, l.kind`,
    sql<DailySalesRow[]>`
      select to_char((${closedAt} at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day, count(*)::int as orders,
        coalesce(sum(case when o.refund is null then o.price else 0 end), 0)::float8 as revenue,
        coalesce(sum(coalesce(o.cost, 0)), 0)::float8 as cost
      from orders o where o.status = 'done' and ${closedAt} >= ${since.tigaPuluh}
      group by 1`,
    sql<DailyTopupRow[]>`
      select to_char((created_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day, count(*)::int as paid,
        coalesce(sum(pay_amount), 0)::float8 as amount,
        coalesce(sum(${kept}), 0)::float8 as kept
      from topups where status = 'paid' and created_at >= ${since.tigaPuluh}
      group by 1`,
    sql<DailyBonusRow[]>`
      select to_char((created_at at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD') as day,
        'ADJUSTMENT' as type, kind::text as ref, count(*)::int as count, coalesce(sum(amount), 0)::float8 as amount
      from ledger_entries where kind::text not in ${sql(NOKOSLY_NOT_BONUS)} and created_at >= ${since.tigaPuluh}
      group by 1, 3`,
  ])
  return { sales, topups, bonus, vouchersAvailable: null, dailySales, dailyTopups, dailyBonus }
}

function toSource(rows: SourceRows, todayIso: string): FinanceSource {
  const daily = Array.from({ length: DAILY_DAYS }, (_, i) => addDays(todayIso, i - DAILY_DAYS + 1)).map((day): FinanceDay => {
    const s = rows.dailySales.find((row) => row.day === day)
    const t = rows.dailyTopups.find((row) => row.day === day)
    return {
      day,
      orders: s?.orders ?? 0,
      revenue: s?.revenue ?? 0,
      cost: s?.cost ?? 0,
      ...bonusTotals(rows.dailyBonus.filter((row) => row.day === day)),
      topupPaid: t?.paid ?? 0,
      topupAmount: t?.amount ?? 0,
      topupKept: t?.kept ?? 0,
    }
  })

  const periods = Object.fromEntries(
    FINANCE_PERIODS.map(({ id }): [FinancePeriodId, FinancePeriod] => {
      const s = rows.sales.find((row) => row.id === id)
      const t = rows.topups.find((row) => row.id === id)
      return [
        id,
        {
          sales: { orders: s?.orders ?? 0, revenue: s?.revenue ?? 0, cost: s?.cost ?? 0 },
          topups: {
            paid: t?.paid ?? 0,
            paidAmount: t?.paid_amount ?? 0,
            expired: t?.expired ?? 0,
            failed: t?.failed ?? 0,
            replaced: t?.replaced ?? 0,
            pending: t?.pending ?? 0,
            kept: t?.kept ?? 0,
            estimated: t?.estimated ?? 0,
          },
          bonus: bonusLines(rows.bonus.filter((row) => row.id === id)),
        },
      ]
    }),
  ) as Record<FinancePeriodId, FinancePeriod>

  return { periods, daily, vouchersAvailable: rows.vouchersAvailable }
}

/** Sales, topup outcomes and bonus spend for today, the last 7 and 30 days (WIB days, today included) and all time, per app and both. */
export async function getFinance(now = new Date()): Promise<Finance> {
  const today = startOfTodayInJakarta(now)
  const daysAgo = (days: number) => new Date(today.getTime() - (days - 1) * DAY_MS)
  const since = { hariIni: daysAgo(1), tujuh: daysAgo(7), tigaPuluh: daysAgo(30), semua: new Date(0) }
  const [pingRows, nokoslyRows] = await Promise.all([
    loadPingRows(pingDb(), since).catch((error: Error) => {
      throw new Error(`Gagal baca DB Ping: ${error.message}`)
    }),
    loadNokoslyRows(nokoslyDb(), since).catch((error: Error) => {
      throw new Error(`Gagal baca DB Nokosly: ${error.message}`)
    }),
  ])

  const todayIso = jakartaDay(now)
  const ping = toSource(pingRows, todayIso)
  const nokosly = toSource(nokoslyRows, todayIso)
  return {
    generatedAt: now.toISOString(),
    cashiFeeRate: config.cashiFeeRate,
    views: { ping, nokosly, gabungan: combineFinance(ping, nokosly) },
  }
}

function sourceForViewer(source: FinanceSource): FinanceSource {
  const periods: FinanceSource['periods'] = {}
  for (const { id, days } of FINANCE_PERIODS) {
    const period = source.periods[id]
    if (period && days <= PARTNER_HISTORY_DAYS) periods[id] = { ...period, topups: { ...period.topups, paidAmount: 0 } }
  }
  const daily = source.daily.slice(-PARTNER_HISTORY_DAYS).map((day) => ({ ...day, topupAmount: 0 }))
  return { ...source, periods, daily }
}

/**
 * A partner sees the keuangan tab like the owner, except the rupiah paid in topups and anything older than
 * PARTNER_HISTORY_DAYS: the 30-day period and the older daily bars never leave the server for them, and the topup sums
 * are blanked so the konversi topup panel shows them masked. Topup counts, the conversion rate and what topups left after
 * the gateway fee (part of the bersih the hub shows them too) stay exact.
 */
export function financeForViewer(finance: Finance, role: Role | null): Finance {
  if (role === 'owner') return finance
  const views = Object.fromEntries(FINANCE_VIEWS.map(({ id }) => [id, sourceForViewer(finance.views[id])])) as Finance['views']
  return { ...finance, views }
}
