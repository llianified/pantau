import { buildPayoff, type PayoffAnchor } from '@/lib/build-payoff'
import { latestCashCheck } from '@/lib/cash-check-store'
import type { CashCheck } from '@/lib/cash-check-types'
import { config } from '@/lib/config'
import { addDays } from '@/lib/format'
import type { Payoff } from '@/lib/payoff-types'
import { type DayRow, loadPayoffRaw, loadPayoffTotals, type PayoffTotals } from '@/lib/sources'
import { getStats } from '@/lib/stats'

function valueOn(rows: DayRow[], day: string) {
  return rows.find((r) => r.day === day)?.value ?? 0
}

function netOf({ ping, nokosly }: Record<'ping' | 'nokosly', PayoffTotals>) {
  return (
    ping.margin.margin +
    nokosly.margin.margin -
    ping.bonus.bonus -
    nokosly.bonus.bonus +
    ping.topup.topup +
    nokosly.topup.topup
  )
}

/** pantau's own cash checks win over the two apps; without a pantau database (local setups) there is simply no check. */
async function loadLatestCheck(): Promise<CashCheck | null> {
  if (!process.env.PANTAU_DATABASE_URL) return null
  return latestCashCheck().catch((error: Error) => {
    throw new Error(`Gagal baca DB pantau: ${error.message}`)
  })
}

async function loadAnchor(check: CashCheck | null, baselineAt: Date): Promise<PayoffAnchor | null> {
  if (!check) return null
  const at = new Date(check.checkedAt)
  if (at < baselineAt) return null
  return {
    at,
    actual: check.actual,
    liabilities: check.liabilities,
    providersIdr: check.providersIdr,
    net: netOf(await loadPayoffTotals(at)),
  }
}

export async function getPayoff(): Promise<Payoff> {
  const baselineAt = config.baselineAt
  const [stats, raw, anchor] = await Promise.all([
    getStats(),
    loadPayoffRaw(baselineAt),
    loadLatestCheck().then((check) => loadAnchor(check, baselineAt)),
  ])
  const { ping, nokosly } = raw

  const netOn = (day: string) =>
    valueOn(ping.dailyMargin, day) +
    valueOn(nokosly.dailyMargin, day) -
    valueOn(ping.dailyBonus, day) -
    valueOn(nokosly.dailyBonus, day) +
    valueOn(ping.dailyTopup, day) +
    valueOn(nokosly.dailyTopup, day)

  return buildPayoff({
    now: new Date(stats.generatedAt),
    today: stats.today,
    baselineAt,
    since: {
      pingMargin: ping.margin.margin,
      pingOrders: ping.margin.orders,
      nokoslyMargin: nokosly.margin.margin,
      nokoslyOrders: nokosly.margin.orders,
      pingBonus: ping.bonus.bonus,
      nokoslyBonus: nokosly.bonus.bonus,
      pingTopup: ping.topup.topup,
      nokoslyTopup: nokosly.topup.topup,
      topupFeeEstimated: ping.topup.estimated + nokosly.topup.estimated > 0,
    },
    yesterdayNet: netOn(addDays(stats.today, -1)),
    todayNet: netOn(stats.today),
    avgNetPerDay: stats.total.avgNetPerDay,
    liabilities: stats.liabilities.total,
    providersIdr: stats.providersIdr,
    anchor,
  })
}
