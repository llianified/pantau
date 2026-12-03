import type { Payoff } from '@/lib/payoff-types'
import type { Role } from '@/lib/session'

/**
 * A partner sees only how far the deficit is paid off: the progress, whether it is plus, order counts, the salary split
 * rule and provider balances. Every rupiah figure of the position is blanked here, before it leaves the server, and the
 * page shows it masked. That covers the deficit itself (baseline, remaining, paid, the cash check's correction and what
 * went to the payoff) and anything it can be worked back from: the daily payoff rate and average net, and the days left
 * and finish date, which times the 7-day average net partners see on the hub would give the remaining deficit back.
 * Cash and salary figures stay blanked as before.
 */
export function payoffForViewer(payoff: Payoff, role: Role | null): Payoff {
  if (role === 'owner') return payoff
  return {
    ...payoff,
    baseline: { ...payoff.baseline, deficit: 0, cash: 0 },
    remaining: 0,
    paid: 0,
    reconciled: payoff.reconciled && { ...payoff.reconciled, actual: 0, correction: 0 },
    since: {
      ...payoff.since,
      pingMargin: 0,
      nokoslyMargin: 0,
      pingBonus: 0,
      nokoslyBonus: 0,
      pingTopup: 0,
      nokoslyTopup: 0,
      netMargin: 0,
      salary: 0,
      payoff: 0,
    },
    salaryToday: { allowed: 0, fromNet: 0, running: 0, runningNet: 0 },
    projection: { avgNetPerDay: 0, payoffPerDay: 0, salaryPerMonth: 0, daysLeft: null, eta: null },
    cash: { ...payoff.cash, liabilities: 0, expected: 0 },
  }
}
