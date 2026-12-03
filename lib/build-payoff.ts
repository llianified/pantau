import { config } from '@/lib/config'
import { addDays } from '@/lib/format'
import type { Payoff, PayoffSince } from '@/lib/payoff-types'

/** A saved cash check plus the net margin ping and nokosly made after it. */
export type PayoffAnchor = {
  at: Date
  /** Bank balance typed in at the check. */
  actual: number
  liabilities: number
  providersIdr: number
  /** Net margin since the check, summed the same way as `netMargin`. */
  net: number
}

/** What a net margin pays off once the manager's salary share is taken; a loss pays nothing out as salary. */
function payoffOf(net: number, share: number) {
  return net - Math.max(0, net) * share
}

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
  anchor = null,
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
  /** The latest cash check; one from before the baseline is ignored. */
  anchor?: PayoffAnchor | null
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
  const ruleRemaining = deficit - payoff

  const check = anchor && anchor.at.getTime() >= baselineAt.getTime() ? anchor : null
  const remaining = check
    ? check.liabilities - check.providersIdr - check.actual - payoffOf(check.net, share)
    : ruleRemaining
  const paid = deficit - remaining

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
    paid,
    reconciled: check ? { at: check.at.toISOString(), actual: check.actual, correction: remaining - ruleRemaining } : null,
    isPlus: remaining <= 0,
    progress: deficit > 0 ? Math.min(Math.max(paid / deficit, 0), 1) : 1,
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
