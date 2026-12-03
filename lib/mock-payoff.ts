import { buildPayoff } from '@/lib/build-payoff'
import { dayNet } from '@/lib/build-stats'
import { addDays } from '@/lib/format'
import { createMockStats } from '@/lib/mock-stats'
import type { Payoff } from '@/lib/payoff-types'
import type { DailyPoint } from '@/lib/types'

const BASELINE_DAYS_AGO = 9

const net = (d: DailyPoint | undefined) => (d ? dayNet(d, 'ping') + dayNet(d, 'nokosly') : 0)

/** Matches the newest check in lib/mock-cash-checks.ts: yesterday the bank held this much less than the rule implied. */
const MOCK_CHECK_SHORT = 253_400

export function createMockPayoff(now = new Date()): Payoff {
  const stats = createMockStats(now)
  const baselineDay = addDays(stats.today, -BASELINE_DAYS_AGO)
  const afterBaseline = stats.daily.filter((d) => d.day > baselineDay)
  const sum = (pick: (d: DailyPoint) => number) => afterBaseline.reduce((total, d) => total + pick(d), 0)
  const day = (iso: string) => stats.daily.find((d) => d.day === iso)

  const input = {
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
  }

  // Since the check a day ago only today's net counts; the bank balance is picked so the deficit ends MOCK_CHECK_SHORT above the rule.
  const ruleOnly = buildPayoff(input)
  const netSinceCheck = input.todayNet
  const sinceCheck = netSinceCheck - Math.max(0, netSinceCheck) * ruleOnly.salaryShare
  const actual = input.liabilities - input.providersIdr - sinceCheck - (ruleOnly.remaining + MOCK_CHECK_SHORT)

  return buildPayoff({
    ...input,
    anchor: {
      at: new Date(now.getTime() - 86_400_000),
      actual,
      liabilities: input.liabilities,
      providersIdr: input.providersIdr,
      net: netSinceCheck,
    },
  })
}
