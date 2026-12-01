import { describe, expect, it } from 'vitest'
import { share, summarizeBalances } from '@/lib/balance-summary'
import { balancesForViewer } from '@/lib/balance-viewer'
import { createMockBalanceAnalytics } from '@/lib/mock-balances'
import { createMockProfitSharing } from '@/lib/mock-profit-sharing'
import { createMockTopupFeed } from '@/lib/mock-topups'
import { isPartnerPath } from '@/lib/partner-access'
import { sharingForViewer } from '@/lib/profit-sharing'
import { DEFAULT_TOPUP_QUERY } from '@/lib/topup-types'
import { maskReference, topupFeedForViewer } from '@/lib/topup-viewer'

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

  it('keeps every amount away from partners but keeps counts and statuses', () => {
    const partner = topupFeedForViewer(feed, 'partner')
    expect(partner.topups).toHaveLength(feed.topups.length)
    for (const [index, topup] of partner.topups.entries()) {
      const original = feed.topups[index]
      expect(topup.paid).toBe(0)
      expect(topup.credited).toBe(0)
      expect(topup.bonus).toBe(original.bonus === null ? null : 0)
      expect(topup.href).toBeNull()
      expect(topup.reference).not.toBe(original.reference)
      expect(topup.status).toBe(original.status)
    }
    for (const source of ['ping', 'nokosly'] as const) {
      const summary = partner.summary[source]
      expect(summary?.amount).toBe(0)
      expect(summary?.created).toBe(feed.summary[source]?.created)
      expect(summary?.paid).toBe(feed.summary[source]?.paid)
    }
    expect(partner.summary.nokosly?.bonus).toBeNull()
  })

  it('shortens references', () => {
    expect(maskReference('PING-A1B2C3D4')).toBe('PING•••3D4')
    expect(maskReference('NKS12')).toBe('NK•••')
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

  it('keeps the manager profit away from partners', () => {
    const partner = sharingForViewer(sharing, 'partner')
    expect(partner.profit).toBeNull()
    for (const week of partner.weeks) expect(week.profit).toBeNull()
  })

  it("shows a partner a margin deposit's own margin but never a fixed deposit's", () => {
    expect(sharing.partners.every((deposit) => deposit.capitalProfit !== null)).toBe(true)
    const partner = sharingForViewer(sharing, 'partner')
    const byModel = (model: 'fixed' | 'margin') => partner.partners.filter((deposit) => deposit.returnModel === model)
    expect(byModel('margin').length).toBeGreaterThan(0)
    for (const deposit of byModel('margin')) expect(deposit.capitalProfit).toBe(sharing.partners.find((d) => d.id === deposit.id)?.capitalProfit)
    expect(byModel('fixed').length).toBeGreaterThan(0)
    for (const deposit of byModel('fixed')) expect(deposit.capitalProfit).toBeNull()
    expect(sharingForViewer(sharing, 'owner')).toBe(sharing)
  })
})
