import { buildPayoff } from '@/lib/build-payoff'
import { dayNet } from '@/lib/build-stats'
import { addDays } from '@/lib/format'
import { createMockStats } from '@/lib/mock-stats'
import type { Payoff } from '@/lib/payoff-types'
import type { DailyPoint } from '@/lib/types'

const BASELINE_DAYS_AGO = 9

const net = (d: DailyPoint | undefined) => (d ? dayNet(d, 'ping') + dayNet(d, 'nokosly') : 0)

export function createMockPayoff(now = new Date()): Payoff {
  const stats = createMockStats(now)
  const baselineDay = addDays(stats.today, -BASELINE_DAYS_AGO)
  const afterBaseline = stats.daily.filter((d) => d.day > baselineDay)
  const sum = (pick: (d: DailyPoint) => number) => afterBaseline.reduce((total, d) => total + pick(d), 0)
  const day = (iso: string) => stats.daily.find((d) => d.day === iso)

  return buildPayoff({
    now,
    today: stats.today,
    baselineAt: new Date(`${baselineDay}T09:14:00+07:00`),
    since: {
      pingMargin: sum((d) => d.ping),
      pingOrders: sum((d) => d.pingOrders),
      nokoslyMargin: sum((d) => d.nokosly),
      nokoslyOrders: sum((d) => d.nokoslyOrders),
      pingBonus: sum((d) => d.pingBonus),
      nokoslyBonus: sum((d) => d.nokoslyBonus),
      pingTopup: sum((d) => d.pingTopup),
      nokoslyTopup: sum((d) => d.nokoslyTopup),
      topupFeeEstimated: afterBaseline.some((d) => d.pingTopupEstimated + d.nokoslyTopupEstimated > 0),
    },
    cashiFeeRate: stats.cashiFeeRate,
    yesterdayNet: net(day(addDays(stats.today, -1))),
    todayNet: net(day(stats.today)),
    avgNetPerDay: stats.total.avgNetPerDay,
    liabilities: stats.liabilities.total,
    providersIdr: stats.providersIdr,
  })
}
