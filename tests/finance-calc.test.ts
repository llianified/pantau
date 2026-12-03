import { describe, expect, it } from 'vitest'
import { bonusLines, combineFinance, summarizeFinance } from '@/lib/finance-calc'
import type { FinanceDay, FinancePeriod, FinanceSource } from '@/lib/finance-types'

describe('bonusLines', () => {
  it('labels known sources, merges refunds and keeps promos before corrections', () => {
    const lines = bonusLines([
      { type: 'ADJUSTMENT', ref: 'admin_adjustment', count: 1, amount: 9_000 },
      { type: 'ADJUSTMENT', ref: 'milestone', count: 3, amount: 1_500 },
      { type: 'REFUND', ref: 'order', count: 2, amount: 4_000 },
      { type: 'REFUND', ref: null, count: 1, amount: 1_000 },
      { type: 'ADJUSTMENT', ref: 'voucher', count: 10, amount: 5_000 },
    ])
    expect(lines.map((l) => [l.id, l.kind, l.count, l.amount])).toEqual([
      ['voucher', 'promo', 10, 5_000],
      ['milestone', 'promo', 3, 1_500],
      ['admin_adjustment', 'koreksi', 1, 9_000],
      ['refund', 'koreksi', 3, 5_000],
    ])
  })

  it('keeps a source it does not know under its raw name, outside promo', () => {
    const [line] = bonusLines([{ type: 'ADJUSTMENT', ref: 'spin_wheel', count: 1, amount: 700 }])
    expect(line).toMatchObject({ label: 'spin wheel', kind: 'koreksi', amount: 700 })
  })
})

describe('summarizeFinance', () => {
  const period: FinancePeriod = {
    sales: { orders: 4, revenue: 10_000, cost: 6_000 },
    topups: { paid: 3, paidAmount: 90_000, expired: 1, failed: 0, replaced: 5, pending: 2, kept: -150, estimated: 3 },
    bonus: bonusLines([
      { type: 'ADJUSTMENT', ref: 'voucher', count: 2, amount: 500 },
      { type: 'REFUND', ref: 'order', count: 1, amount: 300 },
    ]),
  }

  it('derives margin, promo share and net (topups included, like the hub) from the period sums', () => {
    const s = summarizeFinance(period)
    expect(s).toMatchObject({ margin: 4_000, marginRate: 40, revenuePerOrder: 2_500, promo: 500, correction: 300, bonusTotal: 800, net: 3_050 })
    expect(s.promoRate).toBeCloseTo(5)
  })

  it('leaves replaced and pending QRIS out of the conversion rate', () => {
    const s = summarizeFinance(period)
    expect(s.ended).toBe(4)
    expect(s.conversion).toBe(75)
    expect(s.averageTopup).toBe(30_000)
  })

  it('returns null rates when there is nothing to divide by', () => {
    const s = summarizeFinance({ sales: { orders: 0, revenue: 0, cost: 0 }, topups: { paid: 0, paidAmount: 0, expired: 0, failed: 0, replaced: 0, pending: 0, kept: 0, estimated: 0 }, bonus: [] })
    expect(s.marginRate).toBeNull()
    expect(s.conversion).toBeNull()
    expect(s.promoRate).toBeNull()
  })
})

describe('combineFinance', () => {
  const day = (iso: string, revenue: number, topupKept: number): FinanceDay => ({
    day: iso, orders: 1, revenue, cost: 100, promo: 10, correction: 0, topupPaid: 1, topupAmount: 5_000, topupKept,
  })
  const ping: FinanceSource = {
    periods: {
      '7-hari': {
        sales: { orders: 4, revenue: 10_000, cost: 6_000 },
        topups: { paid: 3, paidAmount: 90_000, expired: 1, failed: 0, replaced: 5, pending: 0, kept: -150, estimated: 3 },
        bonus: bonusLines([
          { type: 'ADJUSTMENT', ref: 'voucher', count: 2, amount: 500 },
          { type: 'ADJUSTMENT', ref: 'admin_adjustment', count: 1, amount: 200 },
        ]),
      },
    },
    daily: [day('2026-12-01', 1_000, -20), day('2026-12-02', 2_000, -30)],
    vouchersAvailable: 12,
  }
  const nokosly: FinanceSource = {
    periods: {
      '7-hari': {
        sales: { orders: 2, revenue: 3_000, cost: 2_000 },
        topups: { paid: 1, paidAmount: 10_000, expired: 2, failed: 1, replaced: 0, pending: 1, kept: 60, estimated: 0 },
        bonus: bonusLines([
          { type: 'ADJUSTMENT', ref: 'mission', count: 4, amount: 800 },
          { type: 'ADJUSTMENT', ref: 'adjustment', count: 1, amount: 100 },
        ]),
      },
    },
    daily: [day('2026-12-01', 500, 5), day('2026-12-02', 700, 6)],
    vouchersAvailable: null,
  }
  const both = combineFinance(ping, nokosly)

  it('adds every sum and count of the two apps', () => {
    const period = both.periods['7-hari']!
    expect(period.sales).toEqual({ orders: 6, revenue: 13_000, cost: 8_000 })
    expect(period.topups).toEqual({ paid: 4, paidAmount: 100_000, expired: 3, failed: 1, replaced: 5, pending: 1, kept: -90, estimated: 3 })
    expect(summarizeFinance(period).net).toBe(summarizeFinance(ping.periods['7-hari']!).net + summarizeFinance(nokosly.periods['7-hari']!).net)
  })

  it('merges admin adjustments of both apps into one line, promos first', () => {
    expect(both.periods['7-hari']!.bonus.map((l) => [l.id, l.amount])).toEqual([
      ['mission', 800],
      ['voucher', 500],
      ['admin_adjustment', 300],
    ])
  })

  it('adds the days by date and keeps vouchers from the app that has them', () => {
    expect(both.daily.map((d) => [d.day, d.revenue, d.topupKept])).toEqual([
      ['2026-12-01', 1_500, -15],
      ['2026-12-02', 2_700, -24],
    ])
    expect(both.vouchersAvailable).toBe(12)
  })
})
