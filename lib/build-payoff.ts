import { config } from '@/lib/config'
import { addDays } from '@/lib/format'
import type { Payoff, PayoffMilestone, PayoffSince } from '@/lib/payoff-types'

const MILESTONES = [0.25, 0.5, 0.75, 1]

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
}: {
  now: Date
  today: string
  baselineAt: Date
  since: PayoffSince
  /** Net margin of each day counted only from the baseline onward. */
  yesterdayNet: number
  todayNet: number
  avgNetPerDay: number
  liabilities: number
  providersIdr: number
}): Payoff {
  const share = config.salaryShare
  const deficit = config.baselineDeficit

  const netMargin = since.pingMargin + since.nokoslyMargin - since.pingBonus - since.nokoslyBonus
  const salary = Math.max(0, netMargin) * share
  const payoff = netMargin - salary
  const remaining = deficit - payoff

  const payoffPerDay = Math.max(0, avgNetPerDay) * (1 - share)
  const daysLeft = remaining <= 0 ? 0 : payoffPerDay > 0 ? Math.ceil(remaining / payoffPerDay) : null
  const allowed = Math.max(0, yesterdayNet) * share

  const milestones: PayoffMilestone[] = MILESTONES.map((m) => {
    const target = m * deficit
    const reached = payoff >= target
    const days = reached || payoffPerDay <= 0 ? null : Math.ceil((target - payoff) / payoffPerDay)
    const eta = days === null ? null : addDays(today, days)
    return { share: m, target, short: Math.max(0, target - payoff), reached, eta }
  })

  return {
    generatedAt: now.toISOString(),
    today,
    baseline: { at: baselineAt.toISOString(), deficit, cash: config.baselineCash },
    salaryShare: share,
    since: { ...since, netMargin, salary, payoff },
    remaining,
    isPlus: remaining <= 0,
    progress: deficit > 0 ? Math.min(Math.max(payoff / deficit, 0), 1) : 1,
    milestones,
    salaryToday: {
      allowed,
      fromNet: yesterdayNet,
      running: Math.max(0, todayNet) * share,
      runningNet: todayNet,
      ready: allowed > 0,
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
