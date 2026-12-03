import type { CashCheck, CashChecks } from '@/lib/cash-check-types'
import { config } from '@/lib/config'
import { createMockPayoff } from '@/lib/mock-payoff'

/** Weekly checks going back from today: the estimate grows, and the account drifts below it once. */
const HISTORY: { daysAgo: number; expectedDelta: number; difference: number; note: string | null }[] = [
  { daysAgo: 1, expectedDelta: -42_310, difference: -253_400, note: 'bayar domain + vps' },
  { daysAgo: 8, expectedDelta: -612_880, difference: -3_100, note: null },
  { daysAgo: 15, expectedDelta: -1_204_115, difference: 18_500, note: 'gaji minggu lalu belum ditarik' },
]

export function createMockCashChecks(now = new Date()): CashChecks {
  const payoff = createMockPayoff(now)
  const checks: CashCheck[] = HISTORY.map((entry, index) => {
    const expected = payoff.cash.expected + entry.expectedDelta
    return {
      id: HISTORY.length - index,
      checkedAt: new Date(now.getTime() - entry.daysAgo * 86_400_000).toISOString(),
      actual: expected + entry.difference,
      expected,
      liabilities: payoff.cash.liabilities,
      providersIdr: payoff.cash.providersIdr,
      note: entry.note,
    }
  })
  return { generatedAt: payoff.generatedAt, expected: payoff.cash.expected, tolerance: config.cashMatchTolerance, checks }
}
