import type { Payoff } from '@/lib/payoff-types'
import type { Role } from '@/lib/session'

/**
 * A partner sees how the payoff is going, never the money: salary, its share, the deficit, cash and margins stay on the
 * server and the page shows them masked. Progress, reached targets, projected days and order counts stay; they are
 * ratios and dates. The salary share is hidden too: with the daily margin a partner sees, it would give the salary back.
 */
export function payoffForViewer(payoff: Payoff, role: Role | null): Payoff {
  if (role === 'owner') return payoff
  const { since, projection, salaryToday } = payoff
  return {
    ...payoff,
    baseline: { ...payoff.baseline, deficit: 0, cash: 0 },
    salaryShare: 0,
    since: {
      ...since,
      pingMargin: 0,
      nokoslyMargin: 0,
      pingBonus: 0,
      nokoslyBonus: 0,
      netMargin: 0,
      salary: 0,
      payoff: 0,
    },
    remaining: 0,
    milestones: payoff.milestones.map((milestone) => ({ ...milestone, target: 0, short: 0 })),
    salaryToday: { ...salaryToday, allowed: 0, fromNet: 0, running: 0, runningNet: 0 },
    projection: { ...projection, avgNetPerDay: 0, payoffPerDay: 0, salaryPerMonth: 0 },
    cash: { liabilities: 0, providersIdr: 0, expected: 0 },
  }
}
