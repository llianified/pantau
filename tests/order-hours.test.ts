import { describe, expect, it } from 'vitest'
import { createMockOrderFeed } from '@/lib/mock-orders'
import { hourInJakarta, mergeHours, paceChange, peakHour } from '@/lib/order-hours'
import { DEFAULT_FEED_QUERY } from '@/lib/order-types'
import { orderFeedForViewer } from '@/lib/order-viewer'

const row = { orders: 0, done: 0, failed: 0, yesterday: 0, yesterdaySoFar: 0 }

describe('mergeHours', () => {
  it('fills all 24 hours and adds both projects into the same hour', () => {
    const { hours } = mergeHours([
      { ...row, hour: 9, orders: 4, done: 3, failed: 1, yesterday: 2 },
      { ...row, hour: 9, orders: 2, done: 1, yesterday: 5 },
    ])
    expect(hours).toHaveLength(24)
    expect(hours[9]).toEqual({ hour: 9, orders: 6, done: 4, failed: 1, yesterday: 7 })
    expect(hours[10].orders).toBe(0)
  })

  it("compares today's pace with yesterday only up to the same time of day", () => {
    const { pace } = mergeHours([
      { ...row, hour: 8, orders: 10, yesterday: 8, yesterdaySoFar: 8 },
      { ...row, hour: 9, orders: 2, yesterday: 12, yesterdaySoFar: 4 },
      { ...row, hour: 20, yesterday: 30 },
    ])
    expect(pace).toEqual({ today: 12, yesterday: 12 })
  })

  it('ignores rows outside the day', () => {
    const { hours, pace } = mergeHours([{ ...row, hour: 24, orders: 3 }])
    expect(hours.every((h) => h.orders === 0)).toBe(true)
    expect(pace.today).toBe(0)
  })
})

describe('hour helpers', () => {
  it('reads the hour in WIB', () => {
    expect(hourInJakarta('2026-12-01T17:30:00Z')).toBe(0)
    expect(hourInJakarta('2026-12-02T02:05:00Z')).toBe(9)
  })

  it('picks the earliest busiest hour, or none before the first order', () => {
    const { hours } = mergeHours([
      { ...row, hour: 7, orders: 5 },
      { ...row, hour: 13, orders: 5 },
    ])
    expect(peakHour(hours)?.hour).toBe(7)
    expect(peakHour(mergeHours([]).hours)).toBeNull()
  })

  it('reports the pace change only when yesterday had orders by now', () => {
    expect(paceChange({ today: 12, yesterday: 10 })).toBe(20)
    expect(paceChange({ today: 6, yesterday: 8 })).toBe(-25)
    expect(paceChange({ today: 3, yesterday: 0 })).toBeNull()
  })
})

describe('order feed hours', () => {
  it('counts only orders created so far today and keeps them for partners', () => {
    const now = new Date('2026-11-30T05:00:00Z')
    const feed = createMockOrderFeed(DEFAULT_FEED_QUERY, now)
    const currentHour = hourInJakarta(now)
    expect(feed.hours.slice(currentHour + 1).every((h) => h.orders === 0)).toBe(true)
    expect(feed.pace.today).toBe(feed.hours.reduce((sum, h) => sum + h.orders, 0))
    expect(feed.pace.yesterday).toBeGreaterThan(0)
    const partner = orderFeedForViewer(feed, 'partner')
    expect(partner.hours).toEqual(feed.hours)
    expect(partner.pace).toEqual(feed.pace)
  })
})
