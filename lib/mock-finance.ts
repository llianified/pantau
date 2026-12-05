import { config } from '@/lib/config'
import { bonusLines, combineFinance } from '@/lib/finance-calc'
import type { Finance, FinanceDay, FinancePeriod, FinanceSource } from '@/lib/finance-types'
import { addDays } from '@/lib/format'

// Ping's unique codes fall short of cashi's estimated fee; Nokosly's cover the fee it records.
function pingPeriod(scale: number, today = false): FinancePeriod {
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
      kept: n(-14_400),
      estimated: n(60),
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

function nokoslyPeriod(scale: number, today = false): FinancePeriod {
  const n = (value: number) => Math.round(value * scale)
  return {
    sales: { orders: n(120), revenue: n(310_000), cost: n(205_000) },
    topups: {
      paid: n(12),
      paidAmount: n(130_000),
      expired: n(4),
      failed: 0,
      replaced: 0,
      pending: today ? 1 : 0,
      kept: n(780),
      estimated: 0,
    },
    bonus: bonusLines([{ type: 'ADJUSTMENT', ref: 'mission', count: n(6), amount: n(2_400) }]).filter((line) => line.count > 0),
  }
}

/** 30 days of believable ups and downs: a weekend lift, a slow drift upward, and today only partly done. */
function mockDaily(now: Date, size: number, topupKept: number): FinanceDay[] {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now)
  return Array.from({ length: 30 }, (_, i) => {
    const day = addDays(today, i - 29)
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay()
    const wave = 0.75 + 0.2 * Math.sin(i * 1.7) + (weekday === 0 || weekday === 6 ? 0.25 : 0) + i * 0.008
    const scale = (i === 29 ? wave * 0.55 : wave) * size
    const n = (value: number) => Math.round(value * scale)
    return {
      day,
      orders: n(58),
      revenue: n(134_000),
      cost: n(80_000 * (1 + 0.06 * Math.cos(i))),
      promo: n(4_200 * (1 + 0.5 * Math.sin(i * 2.3))),
      correction: i % 9 === 4 ? n(1_800) : 0,
      topupPaid: n(9),
      topupAmount: n(103_000),
      topupKept: n(topupKept),
    }
  })
}

export function createMockFinance(now = new Date()): Finance {
  const ping: FinanceSource = {
    periods: { 'hari-ini': pingPeriod(0.15, true), '7-hari': pingPeriod(1), '30-hari': pingPeriod(4.6), semua: pingPeriod(10) },
    daily: mockDaily(now, 1, -2_100),
    vouchersAvailable: 1_284,
  }
  const nokosly: FinanceSource = {
    periods: { 'hari-ini': nokoslyPeriod(0.15, true), '7-hari': nokoslyPeriod(1), '30-hari': nokoslyPeriod(4.6), semua: nokoslyPeriod(2) },
    daily: mockDaily(now, 0.3, 110),
    vouchersAvailable: null,
  }
  return {
    generatedAt: now.toISOString(),
    cashiFeeRate: config.cashiFeeRate,
    views: { ping, nokosly, gabungan: combineFinance(ping, nokosly) },
  }
}
