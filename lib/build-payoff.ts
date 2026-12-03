import { config } from '@/lib/config'
import { addDays } from '@/lib/format'
import type { Payoff, PayoffSince } from '@/lib/payoff-types'

export function buildPayoff({
  now,
  today,
  baselineAt,
  since,
  yesterdayNet,
  todayNet,
  avgNetPerDay,
  liabilities,
  providersIdr,
  cashiFeeRate = config.cashiFeeRate,
}: {
  now: Date
  today: string
  baselineAt: Date
  since: PayoffSince
  cashiFeeRate?: number
  /** Net margin of each day counted only from the baseline onward. */
  yesterdayNet: number
  todayNet: number
  avgNetPerDay: number
  liabilities: number
  providersIdr: number
}): Payoff {
  const share = config.salaryShare
  const deficit = config.baselineDeficit

  const netMargin =
    since.pingMargin +
    since.nokoslyMargin -
    since.pingBonus -
    since.nokoslyBonus +
    since.pingTopup +
    since.nokoslyTopup
  const salary = Math.max(0, netMargin) * share
  const payoff = netMargin - salary
  const remaining = deficit - payoff

  const payoffPerDay = Math.max(0, avgNetPerDay) * (1 - share)
  const daysLeft = remaining <= 0 ? 0 : payoffPerDay > 0 ? Math.ceil(remaining / payoffPerDay) : null

  return {
    generatedAt: now.toISOString(),
    today,
    cashiFeeRate,
    baseline: { at: baselineAt.toISOString(), deficit, cash: config.baselineCash },
    salaryShare: share,
    since: { ...since, netMargin, salary, payoff },
    remaining,
    isPlus: remaining <= 0,
    progress: deficit > 0 ? Math.min(Math.max(payoff / deficit, 0), 1) : 1,
    salaryToday: {
      allowed: Math.max(0, yesterdayNet) * share,
      fromNet: yesterdayNet,
      running: Math.max(0, todayNet) * share,
      runningNet: todayNet,
    },
    projection: {
      avgNetPerDay,
      payoffPerDay,
      salaryPerMonth: Math.max(0, avgNetPerDay) * share * 30,
      daysLeft,
      eta: daysLeft === null ? null : addDays(today, daysLeft),
    },
    cash: {
      liabilities,
      providersIdr,
      expected: liabilities - providersIdr - remaining,
    },
  }
}
