import { pingDb } from '@/lib/db'
import { bonusLines, type LedgerBonusRow } from '@/lib/finance-calc'
import { FINANCE_PERIODS, type Finance, type FinancePeriod, type FinancePeriodId } from '@/lib/finance-types'
import { startOfTodayInJakarta } from '@/lib/order-types'
import type { Role } from '@/lib/session'

const DAY_MS = 86_400_000

type SalesRow = { id: FinancePeriodId; orders: number; revenue: number; cost: number }
type TopupRow = { id: FinancePeriodId; paid: number; paid_amount: number; expired: number; failed: number; replaced: number; pending: number }
type BonusRow = LedgerBonusRow & { id: FinancePeriodId }

/** Ping's sales, topup outcomes and bonus spend for today and the last 7 and 30 days (WIB days, today included). */
export async function getFinance(now = new Date()): Promise<Finance> {
  const sql = pingDb()
  const today = startOfTodayInJakarta(now)
  const [hariIni, tujuh, tigaPuluh] = FINANCE_PERIODS.map((p) => new Date(today.getTime() - (p.days - 1) * DAY_MS))
  const periods = sql`with p(id, since) as (values
    ('hari-ini', ${hariIni}::timestamptz), ('7-hari', ${tujuh}::timestamptz), ('30-hari', ${tigaPuluh}::timestamptz))`

  const [sales, topups, bonus, vouchers] = await Promise.all([
    sql<SalesRow[]>`${periods}
      select p.id, count(o.id)::int as orders,
        coalesce(sum(o.price_idr), 0)::float8 as revenue,
        coalesce(sum(o.provider_cost_usd * o.fx_rate), 0)::float8 as cost
      from p left join orders o on o.status = 'COMPLETED' and o.completed_at >= p.since
      group by p.id`,
    sql<TopupRow[]>`${periods}
      select p.id,
        count(pay.id) filter (where pay.status = 'PAID')::int as paid,
        coalesce(sum(coalesce(pay.total_amount, pay.requested_amount)) filter (where pay.status = 'PAID'), 0)::float8 as paid_amount,
        count(pay.id) filter (where pay.status = 'EXPIRED' and pay.superseded_at is null)::int as expired,
        count(pay.id) filter (where pay.status = 'FAILED')::int as failed,
        count(pay.id) filter (where pay.status <> 'PAID' and pay.superseded_at is not null)::int as replaced,
        count(pay.id) filter (where pay.status in ('CREATING', 'PENDING') and pay.superseded_at is null)::int as pending
      from p left join payments pay on pay.created_at >= p.since
      group by p.id`,
    sql<BonusRow[]>`${periods}
      select p.id, l.type::text as type, l.reference_type as ref, count(*)::int as count, coalesce(sum(l.amount), 0)::float8 as amount
      from p join wallet_ledger l on l.type in ('ADJUSTMENT', 'REFUND') and l.created_at >= p.since
      group by p.id, l.type, l.reference_type`,
    sql<{ available: number }[]>`
      select count(*)::int as available from mission_vouchers
      where status = 'AVAILABLE' and (expires_at is null or expires_at > now())`,
  ])

  const byPeriod = Object.fromEntries(
    FINANCE_PERIODS.map(({ id }): [FinancePeriodId, FinancePeriod] => {
      const s = sales.find((row) => row.id === id)
      const t = topups.find((row) => row.id === id)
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
          },
          bonus: bonusLines(bonus.filter((row) => row.id === id)),
        },
      ]
    }),
  ) as Record<FinancePeriodId, FinancePeriod>

  return { generatedAt: now.toISOString(), periods: byPeriod, vouchersAvailable: vouchers[0]?.available ?? 0 }
}

/** By the owner's choice a partner sees the keuangan figures as they are; this is where to mask them later. */
export function financeForViewer(finance: Finance, _role: Role): Finance {
  return finance
}
