import type { Payoff } from '@/lib/payoff-types'
import type { Role } from '@/lib/session'

/**
 * A partner sees that the business is still in deficit and how fast it is paid off: the baseline and remaining deficit,
 * what has been paid, the projection, order counts, the salary split rule and provider balances. Figures that read as
 * money the owner holds or takes home are blanked here, before they leave the server, and the page shows them masked:
 * the cash estimate (which also gives away the stored user balance total), the manager's salary in every form, and the
 * cumulative margin since the baseline, which next to the split rule would give the salary straight back. The latest cash
 * check keeps its date and its correction to the deficit, but not the bank balance typed in.
 */
export function payoffForViewer(payoff: Payoff, role: Role | null): Payoff {
  if (role === 'owner') return payoff
  return {
    ...payoff,
    baseline: { ...payoff.baseline, cash: 0 },
    reconciled: payoff.reconciled && { ...payoff.reconciled, actual: 0 },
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
    },
    salaryToday: { allowed: 0, fromNet: 0, running: 0, runningNet: 0 },
    projection: { ...payoff.projection, salaryPerMonth: 0 },
    cash: { ...payoff.cash, liabilities: 0, expected: 0 },
  }
}
