import { bonusLines } from '@/lib/finance-calc'
import type { Finance, FinancePeriod } from '@/lib/finance-types'

function period(scale: number, today = false): FinancePeriod {
  const n = (value: number) => Math.round(value * scale)
  return {
    sales: { orders: n(410), revenue: n(940_000), cost: n(560_000) },
    topups: {
      paid: n(60),
      paidAmount: n(720_000),
      expired: n(13),
      failed: n(1),
      replaced: n(4),
      pending: today ? 2 : 0,
    },
    bonus: bonusLines([
      { type: 'ADJUSTMENT', ref: 'voucher', count: n(42), amount: n(18_000) },
      { type: 'ADJUSTMENT', ref: 'top_up_bonus', count: n(1), amount: n(7_000) },
      { type: 'ADJUSTMENT', ref: 'milestone', count: n(9), amount: n(3_400) },
      { type: 'ADJUSTMENT', ref: 'referral', count: n(1), amount: n(1_000) },
      { type: 'ADJUSTMENT', ref: 'bingo', count: n(1), amount: n(200) },
      { type: 'ADJUSTMENT', ref: 'admin_adjustment', count: today ? 0 : n(0.3), amount: today ? 0 : n(2_000) },
      { type: 'REFUND', ref: 'order', count: today ? 0 : n(0.3), amount: today ? 0 : n(1_200) },
    ]).filter((line) => line.count > 0),
  }
}

export function createMockFinance(now = new Date()): Finance {
  return {
    generatedAt: now.toISOString(),
    periods: { 'hari-ini': period(0.15, true), '7-hari': period(1), '30-hari': period(4.6) },
    vouchersAvailable: 1_284,
  }
}
