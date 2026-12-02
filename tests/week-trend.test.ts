import { describe, expect, it } from 'vitest'
import { buildStats, CHART_DAYS, LOADED_DAYS, statsDays } from '@/lib/build-stats'
import { addDays } from '@/lib/format'
import { relativeChange } from '@/lib/trend'
import type { DailyPoint } from '@/lib/types'

// Noon WIB on 2 Dec 2026.
const now = new Date('2026-12-02T05:00:00Z')
const today = '2026-12-02'

// Each day before today earns its age in days times 1.000 on Ping, so every week sums to a known total.
function day(iso: string): DailyPoint {
  const age = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${iso}T00:00:00Z`)) / 86_400_000)
  return { day: iso, ping: age * 1_000, nokosly: 500, pingOrders: 2, nokoslyOrders: 1, pingBonus: 100, nokoslyBonus: 0 }
}

const stats = buildStats({
  now,
  daily: statsDays(today).map(day),
  wallets: { ping: { total: 0, users: 0 }, nokosly: { total: 0, users: 0 } },
  providers: [],
  usage: [],
  fxRate: 18_400,
})

describe('week trend', () => {
  it('loads today plus two whole weeks, oldest first', () => {
    const days = statsDays(today)
    expect(days).toHaveLength(LOADED_DAYS)
    expect(days[0]).toBe(addDays(today, -14))
    expect(days.at(-1)).toBe(today)
  })

  it('still charts only the last 14 days', () => {
    expect(stats.daily).toHaveLength(CHART_DAYS)
    expect(stats.daily[0].day).toBe(addDays(today, -13))
  })

  it('splits the two weeks without overlap, today in neither', () => {
    // Ages 1-7 make this week, ages 8-14 the week before.
    expect(stats.projects.ping.week.margin).toBe((1 + 2 + 3 + 4 + 5 + 6 + 7) * 1_000)
    expect(stats.projects.ping.prevWeek.margin).toBe((8 + 9 + 10 + 11 + 12 + 13 + 14) * 1_000)
    expect(stats.projects.ping.prevWeek.orders).toBe(14)
    expect(stats.projects.ping.prevWeek.net).toBe(stats.projects.ping.prevWeek.margin - 700)
  })

  it('adds both projects into the total week before', () => {
    const { ping, nokosly } = stats.projects
    expect(stats.total.prevWeek.net).toBe(ping.prevWeek.net + nokosly.prevWeek.net)
    expect(stats.total.prevWeek.orders).toBe(21)
  })
})

describe('relativeChange', () => {
  it('measures against the size of the previous value', () => {
    expect(relativeChange(112, 100)).toBeCloseTo(0.12)
    expect(relativeChange(50, 100)).toBeCloseTo(-0.5)
    expect(relativeChange(-50, -100)).toBeCloseTo(0.5)
  })

  it('has nothing to compare against an empty week', () => {
    expect(relativeChange(100, 0)).toBeNull()
  })
})
