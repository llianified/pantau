import { describe, expect, it } from 'vitest'
import { share, summarizeBalances } from '@/lib/balance-summary'
import { balancesForViewer } from '@/lib/balance-viewer'
import { buyersForViewer } from '@/lib/buyers'
import { createMockBuyers } from '@/lib/mock-buyers'
import { financeForViewer } from '@/lib/finance'
import { summarizeFinance } from '@/lib/finance-calc'
import { FINANCE_PERIODS, FINANCE_VIEWS } from '@/lib/finance-types'
import { createMockFinance } from '@/lib/mock-finance'
import { createMockBalanceAnalytics } from '@/lib/mock-balances'
import { createMockPayoff } from '@/lib/mock-payoff'
import { createMockProfitSharing } from '@/lib/mock-profit-sharing'
import { createMockTopupFeed } from '@/lib/mock-topups'
import { createMockOrderFeed } from '@/lib/mock-orders'
import { DEFAULT_FEED_QUERY } from '@/lib/order-types'
import { orderFeedForViewer } from '@/lib/order-viewer'
import { HIDDEN_IDENTITY, isPartnerPath, PARTNER_HISTORY_DAYS, withinPartnerHistory } from '@/lib/partner-access'
import { payoffForViewer } from '@/lib/payoff-viewer'
import { sharingForViewer } from '@/lib/profit-sharing'
import { DEFAULT_TOPUP_QUERY } from '@/lib/topup-types'
import { topupFeedForViewer } from '@/lib/topup-viewer'

const NOW = new Date('2026-11-30T05:00:00Z')

describe('partner access', () => {
  it('opens every page, each API with a server-side filter', () => {
    for (const path of ['/', '/orders', '/topups', '/saldo', '/posisi', '/investasi']) expect(isPartnerPath(path)).toBe(true)
    for (const api of ['stats', 'orders', 'topups', 'saldo', 'posisi', 'investasi']) expect(isPartnerPath(`/api/${api}`)).toBe(true)
  })

  it('keeps the old gaji paths and anything not listed closed', () => {
    expect(isPartnerPath('/gaji')).toBe(false)
    expect(isPartnerPath('/api/gaji')).toBe(false)
    expect(isPartnerPath('/api/dev/stats')).toBe(false)
    expect(isPartnerPath('/admin')).toBe(false)
  })
})

describe('payoffForViewer', () => {
  const payoff = createMockPayoff(NOW)

  it('gives the owner everything', () => {
    expect(payoffForViewer(payoff, 'owner')).toBe(payoff)
  })

  it('leaves partners only the progress: every deficit, cash, salary and margin amount and the projection are blanked', () => {
    const partner = payoffForViewer(payoff, 'partner')
    expect(partner.baseline).toEqual({ ...payoff.baseline, deficit: 0, cash: 0 })
    expect(partner.cash).toEqual({ ...payoff.cash, liabilities: 0, expected: 0 })
    expect(partner.salaryToday).toEqual({ allowed: 0, fromNet: 0, running: 0, runningNet: 0 })
    expect(partner.projection).toEqual({ avgNetPerDay: 0, payoffPerDay: 0, salaryPerMonth: 0, daysLeft: null, eta: null })
    expect(partner.since).toEqual({
      ...payoff.since,
      pingMargin: 0,
      nokoslyMargin: 0,
      pingBonus: 0,
      nokoslyBonus: 0,
      pingTopup: 0,
      nokoslyTopup: 0,
      netMargin: 0,
      salary: 0,
      payoff: 0,
    })
    expect(partner.since.pingOrders).toBe(payoff.since.pingOrders)
    expect(partner.remaining).toBe(0)
    expect(partner.paid).toBe(0)
    expect(partner.progress).toBe(payoff.progress)
    expect(partner.isPlus).toBe(payoff.isPlus)
    expect(payoff.reconciled).not.toBeNull()
    expect(partner.reconciled).toEqual({ ...payoff.reconciled, actual: 0, correction: 0 })
    expect(partner.salaryShare).toBe(payoff.salaryShare)
    expect(payoffForViewer(payoff, null).cash.expected).toBe(0)
  })
})

describe('topupFeedForViewer', () => {
  const feed = createMockTopupFeed(DEFAULT_TOPUP_QUERY, NOW)

  it('gives the owner everything', () => {
    expect(topupFeedForViewer(feed, 'owner')).toBe(feed)
  })

  it('blanks the paid and credited rupiah and the buyer for partners, keeping counts, bonuses and full references', () => {
    const partner = topupFeedForViewer(feed, 'partner')
    expect(partner.amountsHidden).toBe(true)
    expect(partner.topups).toHaveLength(feed.topups.length)
    for (const [index, topup] of partner.topups.entries()) {
      const owner = feed.topups[index]
      expect(topup).toEqual({ ...owner, user: owner.user === null ? null : HIDDEN_IDENTITY, paid: 0, credited: 0, href: null })
    }
    expect(feed.topups.some((topup) => topup.user !== null)).toBe(true)
    for (const source of ['ping', 'nokosly'] as const) {
      const owner = feed.summary[source]
      expect(partner.summary[source]).toEqual(owner && { ...owner, amount: 0 })
    }
    expect(topupFeedForViewer(feed, null).topups.every((topup) => topup.paid === 0 && topup.credited === 0)).toBe(true)
  })
})

describe('orderFeedForViewer', () => {
  const feed = createMockOrderFeed(DEFAULT_FEED_QUERY, NOW)

  it('gives the owner everything', () => {
    expect(orderFeedForViewer(feed, 'owner')).toBe(feed)
  })

  it('hides the buyer account and number from partners, keeping cost, margin and a missing number as missing', () => {
    const partner = orderFeedForViewer(feed, 'partner')
    expect(feed.orders.some((order) => order.user !== null && order.phone !== null)).toBe(true)
    for (const [index, order] of partner.orders.entries()) {
      const owner = feed.orders[index]
      expect(order).toEqual({
        ...owner,
        user: owner.user === null ? null : HIDDEN_IDENTITY,
        phone: owner.phone === null ? null : HIDDEN_IDENTITY,
        href: null,
      })
    }
  })
})

describe('partner history window', () => {
  const eightDaysAgo = new Date(NOW.getTime() - 8 * 86_400_000).toISOString()
  const sixDaysAgo = new Date(NOW.getTime() - 6 * 86_400_000).toISOString()

  it('counts 7 days back from now', () => {
    expect(withinPartnerHistory(sixDaysAgo, NOW)).toBe(true)
    expect(withinPartnerHistory(eightDaysAgo, NOW)).toBe(false)
  })

  it('drops orders older than 7 days for partners only', () => {
    const feed = createMockOrderFeed(DEFAULT_FEED_QUERY, NOW)
    const withOld = { ...feed, orders: [...feed.orders, { ...feed.orders[0], id: 'old', createdAt: eightDaysAgo }] }
    expect(orderFeedForViewer(withOld, 'owner').orders.some((order) => order.id === 'old')).toBe(true)
    const partner = orderFeedForViewer(withOld, 'partner')
    expect(partner.orders.some((order) => order.id === 'old')).toBe(false)
    expect(partner.orders).toHaveLength(feed.orders.length)
  })

  it('drops top-ups older than 7 days for partners only', () => {
    const feed = createMockTopupFeed(DEFAULT_TOPUP_QUERY, NOW)
    const withOld = { ...feed, topups: [...feed.topups, { ...feed.topups[0], id: 'old', createdAt: eightDaysAgo }] }
    expect(topupFeedForViewer(withOld, 'owner').topups.some((topup) => topup.id === 'old')).toBe(true)
    const partner = topupFeedForViewer(withOld, 'partner')
    expect(partner.topups.some((topup) => topup.id === 'old')).toBe(false)
    expect(partner.topups).toHaveLength(feed.topups.length)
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

describe('financeForViewer', () => {
  const finance = createMockFinance(NOW)

  it('gives the owner everything', () => {
    expect(financeForViewer(finance, 'owner')).toBe(finance)
  })

  it('blanks only the topup rupiah for partners in every view, keeping counts and the conversion rate', () => {
    const partner = financeForViewer(finance, 'partner')
    for (const { id: viewId } of FINANCE_VIEWS) {
      const ownerView = finance.views[viewId]
      const maskedView = partner.views[viewId]
      for (const { id } of FINANCE_PERIODS.filter((period) => period.days <= PARTNER_HISTORY_DAYS)) {
        const owner = ownerView.periods[id]!
        const masked = maskedView.periods[id]!
        expect(masked.topups).toEqual({ ...owner.topups, paidAmount: 0 })
        expect(masked.sales).toEqual(owner.sales)
        expect(masked.bonus).toEqual(owner.bonus)
        expect(summarizeFinance(masked).conversion).toBe(summarizeFinance(owner).conversion)
      }
      const ownerDays = ownerView.daily.slice(-PARTNER_HISTORY_DAYS)
      for (const [index, day] of maskedView.daily.entries()) {
        expect(day).toEqual({ ...ownerDays[index], topupAmount: 0 })
      }
    }
    expect(financeForViewer(finance, null).views.gabungan.periods['7-hari']?.topups.paidAmount).toBe(0)
  })

  it('sends partners nothing older than 7 days: no 30-day period, only the last 7 daily bars', () => {
    const partner = financeForViewer(finance, 'partner')
    for (const { id: viewId } of FINANCE_VIEWS) {
      const view = partner.views[viewId]
      expect(Object.keys(view.periods).sort()).toEqual(['7-hari', 'hari-ini'])
      expect(view.periods['30-hari']).toBeUndefined()
      expect(finance.views[viewId].daily.length).toBeGreaterThan(PARTNER_HISTORY_DAYS)
      expect(view.daily.map((day) => day.day)).toEqual(finance.views[viewId].daily.slice(-PARTNER_HISTORY_DAYS).map((day) => day.day))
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
    expect(sharing.costs?.ideal).not.toBeNull()
    expect(anonymous.costs?.ideal).toBeNull()
  })
})

describe('buyersForViewer', () => {
  const buyers = createMockBuyers(NOW)

  it('opens pembeli to a partner with the counts and cohorts, but no margin rupiah', () => {
    expect(isPartnerPath('/api/pembeli')).toBe(true)
    expect(buyersForViewer(buyers, 'owner')).toBe(buyers)
    const partner = buyersForViewer(buyers, 'partner')
    expect(partner.cohorts).toEqual(buyers.cohorts)
    expect(partner.topShare).toBe(buyers.topShare)
    expect(partner.pulse).toMatchObject({ active: buyers.pulse.active, lost: buyers.pulse.lost, lostMargin: 0, monthMargin: 0, topMargin: 0 })
  })
})
