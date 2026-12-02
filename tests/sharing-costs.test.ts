import { describe, expect, it } from 'vitest'
import { createMockProfitSharing } from '@/lib/mock-profit-sharing'
import type { ProfitSharing, SharingPartner, SharingWeek } from '@/lib/profit-sharing-types'
import { computeSharingCosts, cutTransfer, parseTopupFees, type SharingCostSettings } from '@/lib/sharing-costs'

const NOW = new Date('2026-12-03T05:00:00+07:00')
const settings: SharingCostSettings = { feePercent: 2, withdrawFee: 5_000, topupFees: { vak: 1.6, smsbower: 1, grizzly: 0 }, opsMonthlyUsd: 15 }

const week = (patch: Partial<SharingWeek>): SharingWeek => ({
  week: '2026-11-30', current: true, usedUsd: 10, principal: 160_000, commission: 56_000, owed: 216_000,
  profit: { total: 400_000, capital: 200_000, ping: 300_000, nokosly: 100_000 }, ...patch,
})
const partner = (patch: Partial<SharingPartner>) => ({ name: 'Sat', depositDate: '2026-11-30', unpaid: 0, ...patch }) as SharingPartner
const sharing = (patch: Partial<ProfitSharing>) =>
  ({ ...createMockProfitSharing(NOW), startDate: '2026-11-30', fxRate: 16_000, ...patch }) as ProfitSharing

describe('parseTopupFees', () => {
  it('keys each provider like the dashboards and skips malformed pairs', () => {
    expect(parseTopupFees('vak-sms:1.6, smsbower:1,grizzly-sms:0,broken,x:-1')).toEqual({ vak: 1.6, smsbower: 1, grizzly: 0 })
  })
})

describe('cutTransfer', () => {
  it('takes the potongan off the total first, then the withdrawal fee once per partner', () => {
    expect(cutTransfer(153_484, 1, settings)).toEqual({ transfer: 153_484, transfers: 1, fee: 3_070, withdrawFee: 5_000, received: 145_414 })
  })

  it('never takes more than the transfer', () => {
    expect(cutTransfer(3_000, 1, settings).received).toBe(0)
    expect(cutTransfer(0, 1, settings)).toMatchObject({ fee: 0, withdrawFee: 0, received: 0 })
  })
})

describe('computeSharingCosts', () => {
  it('cuts the next transfer once per partner, however many deposits they have', () => {
    const costs = computeSharingCosts(
      sharing({ partners: [partner({ unpaid: 64_400 }), partner({ unpaid: 89_084 }), partner({ name: 'Lain', unpaid: -1_000 })] }),
      ['all'],
      settings,
      NOW,
    )
    expect(costs.next).toEqual({ transfer: 153_484, transfers: 1, fee: 3_070, withdrawFee: 5_000, received: 145_414 })
  })

  it('prices the ideal potongan from the top-up fee and the capital share of the running costs', () => {
    const costs = computeSharingCosts(sharing({ weeks: [week({})], partners: [partner({})] }), ['vak'], settings, NOW)
    // 2026-11-30 00:00 to 2026-12-03 05:00 WIB.
    expect(costs.ideal?.days).toBeCloseTo(3 + 5 / 24)
    expect(costs.ideal).toMatchObject({ transfer: 216_000, topupPercent: 1.6, topupCost: 2_560, capitalShare: 0.5, opsCost: 12_833 })
    expect(costs.ideal?.percent).toBeCloseTo(((2_560 + 12_833) / 216_000) * 100)
    expect(costs.ideal?.suggestedPercent).toBe(7.5)
  })

  it('averages every known top-up fee for an all-provider deposit', () => {
    const costs = computeSharingCosts(sharing({ weeks: [week({})], partners: [partner({})] }), ['all'], settings, NOW)
    expect(costs.ideal?.topupPercent).toBeCloseTo((1.6 + 1 + 0) / 3)
  })
})
