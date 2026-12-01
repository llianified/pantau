import { describe, expect, it } from 'vitest'
import { createMockStats } from '@/lib/mock-stats'
import { statsForViewer } from '@/lib/stats'

// Noon WIB, so the mock has today's orders on every provider.
const stats = createMockStats(new Date('2026-11-30T05:00:00Z'))

describe('statsForViewer', () => {
  it('gives the owner everything', () => {
    expect(statsForViewer(stats, 'owner')).toBe(stats)
  })

  it('keeps provider spend and runway away from partners, but says when a balance runs low', () => {
    const partner = statsForViewer(stats, 'partner')
    expect(partner.providerHealth).toHaveLength(stats.providerHealth.length)
    for (const health of partner.providerHealth) {
      expect(Object.keys(health).sort()).toEqual(['done', 'failed', 'id', 'lowRunway', 'lowSuccess', 'name'])
    }
    expect(partner.providerHealth.find((h) => h.id === 'sms-hub')?.lowRunway).toBe(true)
  })

  it('gives partners both issue counts, now that they can open the topup page', () => {
    expect(statsForViewer(stats, 'partner').alerts).toEqual({ orderIssues: 2, topupIssues: 0 })
  })

  it('keeps the 7-day totals and user balance amounts away from partners', () => {
    const partner = statsForViewer(stats, 'partner')
    expect(partner.total.week.net).toBe(0)
    expect(partner.total.avgNetPerDay).toBe(0)
    expect(partner.projects.ping.week.net).toBe(0)
    expect(partner.projects.ping.wallets.total).toBe(0)
    expect(partner.liabilities.total).toBe(0)
    expect(partner.liabilities.ping.total).toBe(0)
  })

  it('still tells partners how many users hold a balance', () => {
    const partner = statsForViewer(stats, 'partner')
    expect(partner.projects.ping.wallets.users).toBe(stats.projects.ping.wallets.users)
    expect(partner.liabilities.nokosly.users).toBe(stats.liabilities.nokosly.users)
  })

  it('keeps the daily margin, as the owner chose', () => {
    const partner = statsForViewer(stats, 'partner')
    expect(partner.total.today).toEqual(stats.total.today)
    expect(partner.daily).toEqual(stats.daily)
  })
})
