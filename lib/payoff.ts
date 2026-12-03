import { buildPayoff } from '@/lib/build-payoff'
import { config } from '@/lib/config'
import { addDays } from '@/lib/format'
import type { Payoff } from '@/lib/payoff-types'
import { type DayRow, loadPayoffRaw } from '@/lib/sources'
import { getStats } from '@/lib/stats'

function valueOn(rows: DayRow[], day: string) {
  return rows.find((r) => r.day === day)?.value ?? 0
}

export async function getPayoff(): Promise<Payoff> {
  const baselineAt = config.baselineAt
  const [stats, raw] = await Promise.all([getStats(), loadPayoffRaw(baselineAt)])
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
  })
}
