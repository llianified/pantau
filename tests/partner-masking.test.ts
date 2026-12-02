import { describe, expect, it } from 'vitest'
import { share, summarizeBalances } from '@/lib/balance-summary'
import { balancesForViewer } from '@/lib/balance-viewer'
import { createMockBalanceAnalytics } from '@/lib/mock-balances'
import { createMockFinance } from '@/lib/mock-finance'
import { createMockProfitSharing } from '@/lib/mock-profit-sharing'
import { createMockTopupFeed } from '@/lib/mock-topups'
import { isPartnerPath } from '@/lib/partner-access'
import { financeForViewer } from '@/lib/finance-viewer'
import { sharingForViewer } from '@/lib/profit-sharing'
import { summarizeFinance } from '@/lib/finance-calc'
import { DEFAULT_TOPUP_QUERY } from '@/lib/topup-types'
import { topupFeedForViewer } from '@/lib/topup-viewer'

const NOW = new Date('2026-11-30T05:00:00Z')

describe('partner access', () => {
  it('opens every page but gaji, each API with a server-side filter', () => {
    for (const path of ['/', '/orders', '/topups', '/saldo', '/investasi']) expect(isPartnerPath(path)).toBe(true)
    for (const api of ['stats', 'orders', 'topups', 'saldo', 'investasi']) expect(isPartnerPath(`/api/${api}`)).toBe(true)
  })

  it('keeps gaji and anything not listed closed', () => {
    expect(isPartnerPath('/gaji')).toBe(false)
    expect(isPartnerPath('/api/gaji')).toBe(false)
    expect(isPartnerPath('/api/dev/stats')).toBe(false)
    expect(isPartnerPath('/admin')).toBe(false)
  })
})

describe('topupFeedForViewer', () => {
  const feed = createMockTopupFeed(DEFAULT_TOPUP_QUERY, NOW)

  it('gives the owner everything', () => {
    expect(topupFeedForViewer(feed, 'owner')).toBe(feed)
  })

  it('gives partners every amount, bonus and full reference, as the owner chose', () => {
    const partner = topupFeedForViewer(feed, 'partner')
    expect(partner.topups).toHaveLength(feed.topups.length)
    for (const [index, topup] of partner.topups.entries()) {
      expect(topup).toEqual({ ...feed.topups[index], href: null })
    }
    expect(partner.summary).toEqual(feed.summary)
  })
})

describe('financeForViewer', () => {
  const finance = createMockFinance(NOW)

  it('gives the owner the complete finance data', () => {
    expect(financeForViewer(finance, 'owner')).toBe(finance)
  })

  it('hides top-up rupiah amounts from partners but preserves conversion and transaction counts', () => {
    const partner = financeForViewer(finance, 'partner')

    for (const id of ['hari-ini', '7-hari', '30-hari'] as const) {
      const ownerPeriod = finance.periods[id]
      const partnerPeriod = partner.periods[id]
      expect(partnerPeriod.topups).toEqual({ ...ownerPeriod.topups, paidAmount: null })
      expect(partnerPeriod.sales).toBe(ownerPeriod.sales)
      expect(partnerPeriod.bonus).toBe(ownerPeriod.bonus)
      expect(summarizeFinance(partnerPeriod).conversion).toBe(summarizeFinance(ownerPeriod).conversion)
      expect(summarizeFinance(partnerPeriod).averageTopup).toBeNull()
    }

    expect(partner.daily).toEqual(finance.daily.map((day) => ({ ...day, topupAmount: null })))
    expect(partner.vouchersAvailable).toBe(finance.vouchersAvailable)
  })
})

describe('balancesForViewer', () => {
  const data = createMockBalanceAnalytics()

  it('gives the owner everything', () => {
    expect(balancesForViewer(data, 'owner')).toBe(data)
  })

  it('turns amounts into shares of the grand total, keeping every percentage and user count', () => {
    const partner = balancesForViewer(data, 'partner')
    const owner = summarizeBalances(data, ['ping', 'nokosly'])
    const masked = summarizeBalances(partner, ['ping', 'nokosly'])

    expect(masked.total).toBeCloseTo(1, 9)
    expect(masked.users).toBe(owner.users)
    expect(share(masked.idle.total, masked.total)).toBeCloseTo(share(owner.idle.total, owner.total), 9)
    expect(share(masked.small.total, masked.total)).toBeCloseTo(share(owner.small.total, owner.total), 9)
    for (const [index, bin] of masked.ages.entries()) {
      expect(bin.users).toBe(owner.ages[index].users)
      expect(bin.total).toBeCloseTo(owner.ages[index].total / owner.total, 9)
    }
  })
})

describe('sharingForViewer', () => {
  const sharing = createMockProfitSharing(NOW)

  it("shows a signed-in friend every investment figure the owner sees, by the owner's choice", () => {
    expect(sharingForViewer(sharing, 'owner')).toBe(sharing)
    expect(sharingForViewer(sharing, 'partner')).toBe(sharing)
  })

  it('still strips the business figures for a request without a session', () => {
    const anonymous = sharingForViewer(sharing, null)
    expect(anonymous.profit).toBeNull()
    for (const week of anonymous.weeks) expect(week.profit).toBeNull()
  })
})
