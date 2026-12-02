import { describe, expect, it } from 'vitest'
import { bonusLines, summarizeFinance } from '@/lib/finance-calc'
import type { FinancePeriod } from '@/lib/finance-types'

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
    topups: { paid: 3, paidAmount: 90_000, expired: 1, failed: 0, replaced: 5, pending: 2 },
    bonus: bonusLines([
      { type: 'ADJUSTMENT', ref: 'voucher', count: 2, amount: 500 },
      { type: 'REFUND', ref: 'order', count: 1, amount: 300 },
    ]),
  }

  it('derives margin, promo share and net from the period sums', () => {
    const s = summarizeFinance(period)
    expect(s).toMatchObject({ margin: 4_000, marginRate: 40, revenuePerOrder: 2_500, promo: 500, correction: 300, bonusTotal: 800, net: 3_200 })
    expect(s.promoRate).toBeCloseTo(5)
  })

  it('leaves replaced and pending QRIS out of the conversion rate', () => {
    const s = summarizeFinance(period)
    expect(s.ended).toBe(4)
    expect(s.conversion).toBe(75)
    expect(s.averageTopup).toBe(30_000)
  })

  it('returns null rates when there is nothing to divide by', () => {
    const s = summarizeFinance({ sales: { orders: 0, revenue: 0, cost: 0 }, topups: { paid: 0, paidAmount: 0, expired: 0, failed: 0, replaced: 0, pending: 0 }, bonus: [] })
    expect(s.marginRate).toBeNull()
    expect(s.conversion).toBeNull()
    expect(s.promoRate).toBeNull()
  })
})
