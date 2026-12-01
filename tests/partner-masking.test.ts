import { describe, expect, it } from 'vitest'
import { share, summarizeBalances } from '@/lib/balance-summary'
import { balancesForViewer } from '@/lib/balance-viewer'
import { buildPayoff } from '@/lib/build-payoff'
import { createMockBalanceAnalytics } from '@/lib/mock-balances'
import { createMockPayoff } from '@/lib/mock-payoff'
import { createMockProfitSharing } from '@/lib/mock-profit-sharing'
import { createMockTopupFeed } from '@/lib/mock-topups'
import { isPartnerPath } from '@/lib/partner-access'
import { payoffForViewer } from '@/lib/payoff-viewer'
import { sharingForViewer } from '@/lib/profit-sharing'
import { DEFAULT_TOPUP_QUERY } from '@/lib/topup-types'
import { maskReference, topupFeedForViewer } from '@/lib/topup-viewer'

const NOW = new Date('2026-11-30T05:00:00Z')

describe('partner access', () => {
  it('opens every page and its API, each with a server-side filter', () => {
    for (const path of ['/', '/orders', '/topups', '/saldo', '/gaji', '/investasi']) expect(isPartnerPath(path)).toBe(true)
    for (const api of ['stats', 'orders', 'topups', 'saldo', 'gaji', 'investasi']) expect(isPartnerPath(`/api/${api}`)).toBe(true)
  })

  it('keeps anything not listed closed', () => {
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

describe('payoffForViewer', () => {
  const payoff = createMockPayoff(NOW)

  it('gives the owner everything', () => {
    expect(payoffForViewer(payoff, 'owner')).toBe(payoff)
  })

  it('keeps salary, its share, deficit, cash and margins away from partners', () => {
    const partner = payoffForViewer(payoff, 'partner')
    expect(partner.salaryShare).toBe(0)
    expect(partner.salaryToday).toMatchObject({ allowed: 0, fromNet: 0, running: 0, runningNet: 0 })
    expect(partner.since).toMatchObject({ pingMargin: 0, nokoslyMargin: 0, netMargin: 0, salary: 0, payoff: 0 })
    expect(partner.baseline).toMatchObject({ deficit: 0, cash: 0 })
    expect(partner.remaining).toBe(0)
    expect(partner.projection).toMatchObject({ avgNetPerDay: 0, payoffPerDay: 0, salaryPerMonth: 0 })
    expect(partner.cash).toEqual({ liabilities: 0, providersIdr: 0, expected: 0 })
    for (const milestone of partner.milestones) expect(milestone).toMatchObject({ target: 0, short: 0 })
  })

  it('keeps progress, targets reached, dates and order counts', () => {
    const partner = payoffForViewer(payoff, 'partner')
    expect(partner.progress).toBe(payoff.progress)
    expect(partner.isPlus).toBe(payoff.isPlus)
    expect(partner.salaryToday.ready).toBe(payoff.salaryToday.ready)
    expect(partner.projection.daysLeft).toBe(payoff.projection.daysLeft)
    expect(partner.projection.eta).toBe(payoff.projection.eta)
    expect(partner.since.pingOrders).toBe(payoff.since.pingOrders)
    expect(partner.milestones.map(({ share, reached, eta }) => ({ share, reached, eta }))).toEqual(
      payoff.milestones.map(({ share, reached, eta }) => ({ share, reached, eta })),
    )
  })
})

describe('buildPayoff milestones', () => {
  it('projects each target from the payoff pace', () => {
    const payoff = buildPayoff({
      now: NOW,
      today: '2026-11-30',
      baselineAt: new Date('2026-11-20T00:00:00+07:00'),
      since: { pingMargin: 1_000_000, pingOrders: 10, nokoslyMargin: 0, nokoslyOrders: 0, pingBonus: 0, nokoslyBonus: 0 },
      yesterdayNet: 100_000,
      todayNet: 50_000,
      avgNetPerDay: 100_000,
      liabilities: 0,
      providersIdr: 0,
    })
    const deficit = payoff.baseline.deficit
    const paid = payoff.since.payoff
    const perDay = payoff.projection.payoffPerDay
    for (const milestone of payoff.milestones) {
      const target = milestone.share * deficit
      expect(milestone.target).toBe(target)
      expect(milestone.reached).toBe(paid >= target)
      expect(milestone.short).toBe(Math.max(0, target - paid))
      if (!milestone.reached && perDay > 0) expect(milestone.eta).not.toBeNull()
    }
    expect(payoff.salaryToday.ready).toBe(payoff.salaryToday.allowed > 0)
  })
})

describe('sharingForViewer', () => {
  const sharing = createMockProfitSharing(NOW)

  it('keeps the manager profit away from partners', () => {
    const partner = sharingForViewer(sharing, 'partner')
    expect(partner.profit).toBeNull()
    for (const week of partner.weeks) expect(week.profit).toBeNull()
  })
})
