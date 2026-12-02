import { bonusLines } from '@/lib/finance-calc'
import type { Finance, FinanceDay, FinancePeriod } from '@/lib/finance-types'
import { addDays } from '@/lib/format'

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

/** 30 days of believable ups and downs: a weekend lift, a slow drift upward, and today only partly done. */
function mockDaily(now: Date): FinanceDay[] {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now)
  return Array.from({ length: 30 }, (_, i) => {
    const day = addDays(today, i - 29)
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay()
    const wave = 0.75 + 0.2 * Math.sin(i * 1.7) + (weekday === 0 || weekday === 6 ? 0.25 : 0) + i * 0.008
    const scale = i === 29 ? wave * 0.55 : wave
    const n = (value: number) => Math.round(value * scale)
    return {
      day,
      orders: n(58),
      revenue: n(134_000),
      cost: n(80_000 * (1 + 0.06 * Math.cos(i))),
      promo: n(4_200 * (1 + 0.5 * Math.sin(i * 2.3))),
      correction: i % 9 === 4 ? 1_800 : 0,
      topupPaid: n(9),
      topupAmount: n(103_000),
    }
  })
}

export function createMockFinance(now = new Date()): Finance {
  return {
    generatedAt: now.toISOString(),
    periods: { 'hari-ini': period(0.15, true), '7-hari': period(1), '30-hari': period(4.6) },
    daily: mockDaily(now),
    vouchersAvailable: 1_284,
  }
}
