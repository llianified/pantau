import { describe, expect, it } from 'vitest'
import { createMockOrderFeed } from '@/lib/mock-orders'
import { formatClock, netMargin, orderTimeline, statusLabel, timelineReach } from '@/lib/order-detail'
import { DEFAULT_FEED_QUERY, type FeedOrder } from '@/lib/order-types'
import { orderFeedForViewer } from '@/lib/order-viewer'

const base: FeedOrder = {
  id: 'pg_1',
  source: 'ping',
  createdAt: '2026-01-12T03:00:00.000Z',
  service: 'WhatsApp',
  country: 'Indonesia',
  countryIso: 'ID',
  provider: '5SIM',
  user: 'ri***@gmail.com',
  phone: '+6281•••1234',
  price: 8_000,
  margin: null,
  status: 'aktif',
  rawStatus: 'active',
  issue: null,
  href: 'https://admin.example/admin/orders/pg_1',
  codeAt: null,
  codeDigits: null,
  closedAt: null,
  expiresAt: '2026-01-12T03:20:00.000Z',
  refunded: 0,
  cost: 5_000,
  costUsd: 0.3,
  fxRate: 16_500,
}

describe('orderTimeline', () => {
  it('marks the wait as the live step while no code has come in', () => {
    const steps = orderTimeline(base)
    expect(steps.map((s) => s.state)).toEqual(['done', 'current', 'pending', 'pending'])
    expect(timelineReach(steps)).toBe(1)
  })

  it('runs to the end for a completed order', () => {
    const steps = orderTimeline({
      ...base,
      status: 'selesai',
      rawStatus: 'completed',
      codeAt: '2026-01-12T03:01:10.000Z',
      closedAt: '2026-01-12T03:02:00.000Z',
    })
    expect(steps.map((s) => s.state)).toEqual(['done', 'done', 'done', 'done'])
    expect(steps[3].label).toBe('selesai')
    expect(timelineReach(steps)).toBe(3)
  })

  it('skips the code step and names the ending for an expired order', () => {
    const steps = orderTimeline({ ...base, status: 'batal', rawStatus: 'expired' })
    expect(steps[2].state).toBe('skipped')
    expect(steps[3]).toMatchObject({ state: 'ended', label: 'kedaluwarsa' })
    expect(timelineReach(steps)).toBe(3)
  })

  it('flags a provider failure', () => {
    const steps = orderTimeline({ ...base, status: 'gagal', rawStatus: 'failed_upstream' })
    expect(steps[3].state).toBe('failed')
  })
})

describe('order detail helpers', () => {
  it('labels cancellations by how they happened', () => {
    expect(statusLabel({ status: 'batal', rawStatus: 'cancelled' })).toBe('dibatalkan')
    expect(statusLabel({ status: 'batal', rawStatus: 'expired' })).toBe('kedaluwarsa')
  })

  it('takes refunds off the margin', () => {
    expect(netMargin({ margin: 3_000, refunded: 8_000 })).toBe(-5_000)
    expect(netMargin({ margin: null, refunded: 8_000 })).toBeNull()
  })

  it('formats clocks under and over an hour', () => {
    expect(formatClock(65_000)).toBe('01:05')
    expect(formatClock(3_900_000)).toBe('1j 05m')
    expect(formatClock(-5)).toBe('00:00')
  })
})

describe('orderFeedForViewer', () => {
  const feed = createMockOrderFeed(DEFAULT_FEED_QUERY, new Date('2026-01-12T05:00:00.000Z'))

  it('keeps costs and admin links for the owner', () => {
    expect(orderFeedForViewer(feed, 'owner')).toBe(feed)
  })

  it('keeps costs and margins but drops admin links for a partner', () => {
    const shared = orderFeedForViewer(feed, 'partner')
    expect(shared.orders.length).toBe(feed.orders.length)
    for (const [index, order] of shared.orders.entries()) {
      const original = feed.orders[index]
      expect(order.href).toBeNull()
      expect(order).toMatchObject({
        margin: original.margin,
        cost: original.cost,
        costUsd: original.costUsd,
        fxRate: original.fxRate,
      })
    }
    expect(shared.summary).toEqual(feed.summary)
  })

  it('keeps what the customer saw for a partner', () => {
    const shared = orderFeedForViewer(feed, 'partner')
    expect(shared.orders.map((o) => [o.refunded, o.codeAt, o.closedAt])).toEqual(
      feed.orders.map((o) => [o.refunded, o.codeAt, o.closedAt]),
    )
  })
})
