import { describe, expect, it } from 'vitest'
import { createMockStats } from '@/lib/mock-stats'
import { PARTNER_HISTORY_DAYS } from '@/lib/partner-access'
import { statsForViewer } from '@/lib/stats'

// Noon WIB, so the mock has today's orders on every provider.
const stats = createMockStats(new Date('2026-11-30T05:00:00Z'))

describe('statsForViewer', () => {
  it('gives the owner everything', () => {
    expect(statsForViewer(stats, 'owner')).toBe(stats)
  })

  it('gives partners provider runway and spend, as the owner chose', () => {
    expect(statsForViewer(stats, 'partner').providerHealth).toEqual(stats.providerHealth)
  })

  it('gives partners both issue counts, now that they can open the topup page', () => {
    expect(statsForViewer(stats, 'partner').alerts).toEqual({ orderIssues: 2, topupIssues: 0 })
  })

  it('gives partners the 7-day totals and average, as the owner chose', () => {
    const partner = statsForViewer(stats, 'partner')
    expect(partner.total.week).toEqual(stats.total.week)
    expect(partner.total.avgNetPerDay).toBe(stats.total.avgNetPerDay)
    expect(partner.projects.ping.week).toEqual(stats.projects.ping.week)
    expect(partner.projects.nokosly.yesterday).toEqual(stats.projects.nokosly.yesterday)
  })

  it('keeps the week before, 8 to 14 days ago, away from partners', () => {
    const partner = statsForViewer(stats, 'partner')
    const empty = { margin: 0, bonus: 0, topup: 0, net: 0, orders: 0 }
    expect(partner.total.prevWeek).toEqual(empty)
    expect(partner.projects.ping.prevWeek).toEqual(empty)
    expect(partner.projects.nokosly.prevWeek).toEqual(empty)
  })

  it('keeps the user balance amounts away from partners', () => {
    const partner = statsForViewer(stats, 'partner')
    expect(partner.projects.ping.wallets.total).toBe(0)
    expect(partner.liabilities.total).toBe(0)
    expect(partner.liabilities.ping.total).toBe(0)
  })

  it('still tells partners how many users hold a balance', () => {
    const partner = statsForViewer(stats, 'partner')
    expect(partner.projects.ping.wallets.users).toBe(stats.projects.ping.wallets.users)
    expect(partner.liabilities.nokosly.users).toBe(stats.liabilities.nokosly.users)
  })

  it('keeps the daily margin of the last 7 days only', () => {
    const partner = statsForViewer(stats, 'partner')
    expect(partner.total.today).toEqual(stats.total.today)
    expect(stats.daily.length).toBeGreaterThan(PARTNER_HISTORY_DAYS)
    expect(partner.daily).toEqual(stats.daily.slice(-PARTNER_HISTORY_DAYS))
  })
})
