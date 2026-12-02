import { describe, expect, it } from 'vitest'
import { config } from '@/lib/config'
import { createMockOrderFeed } from '@/lib/mock-orders'
import { rankCountries, rankServices, TOP_COUNTRIES, TOP_SERVICES } from '@/lib/order-services'
import { DEFAULT_FEED_QUERY } from '@/lib/order-types'
import { orderFeedForViewer } from '@/lib/order-viewer'

describe('rankServices', () => {
  it('adds the same service from both projects, whatever its spelling', () => {
    const [top] = rankServices([
      { service: 'WhatsApp', done: 3, failed: 1, margin: 6_000 },
      { service: ' whatsapp ', done: 2, failed: 0, margin: 4_000 },
    ])
    expect(top).toMatchObject({ service: 'WhatsApp', done: 5, failed: 1, margin: 10_000 })
  })

  it('ranks by margin, then by completed orders', () => {
    const ranked = rankServices([
      { service: 'telegram', done: 9, failed: 0, margin: 5_000 },
      { service: 'shopee', done: 2, failed: 0, margin: 8_000 },
      { service: 'gojek', done: 4, failed: 0, margin: 5_000 },
    ])
    expect(ranked.map((s) => s.service)).toEqual(['shopee', 'telegram', 'gojek'])
  })

  it('keeps only the top services and drops ones with nothing ended', () => {
    const rows = Array.from({ length: TOP_SERVICES + 3 }, (_, i) => ({ service: `s${i}`, done: 1, failed: 0, margin: i }))
    const ranked = rankServices([...rows, { service: 'idle', done: 0, failed: 0, margin: 0 }])
    expect(ranked).toHaveLength(TOP_SERVICES)
    expect(ranked.some((s) => s.service === 'idle')).toBe(false)
  })

  it('groups orders without a service name together', () => {
    const [top] = rankServices([
      { service: null, done: 1, failed: 0, margin: 100 },
      { service: '', done: 1, failed: 0, margin: 100 },
    ])
    expect(top).toMatchObject({ service: '—', done: 2 })
  })

  it('flags a low success rate only once enough orders have ended', () => {
    const failing = Math.ceil(config.minEndedOrders * (1 - config.minSuccessRate)) + 1
    const [few] = rankServices([{ service: 'few', done: 0, failed: config.minEndedOrders - 1, margin: 0 }])
    const [many] = rankServices([
      { service: 'many', done: config.minEndedOrders - failing, failed: failing, margin: 0 },
    ])
    expect(few.lowSuccess).toBe(false)
    expect(many.lowSuccess).toBe(true)
  })
})

describe('rankCountries', () => {
  it('merges a country on its ISO code, whatever each project calls it', () => {
    const [top] = rankCountries([
      { country: 'Indonesia', iso: 'ID', done: 3, failed: 1, margin: 6_000 },
      { country: 'indonesia ', iso: 'id', done: 2, failed: 0, margin: 4_000 },
    ])
    expect(top).toMatchObject({ country: 'Indonesia', iso: 'ID', done: 5, failed: 1, margin: 10_000 })
  })

  it('falls back to the name without a code and ranks like the services', () => {
    const ranked = rankCountries([
      { country: 'Vietnam', iso: null, done: 2, failed: 0, margin: 3_000 },
      { country: 'vietnam', iso: '', done: 1, failed: 0, margin: 3_000 },
      { country: 'Filipina', iso: 'PH', done: 9, failed: 0, margin: 5_000 },
      { country: null, iso: null, done: 0, failed: 0, margin: 0 },
    ])
    expect(ranked.map((c) => [c.country, c.margin])).toEqual([
      ['Vietnam', 6_000],
      ['Filipina', 5_000],
    ])
  })

  it('keeps only the top countries', () => {
    const rows = Array.from({ length: TOP_COUNTRIES + 2 }, (_, i) => ({ country: `c${i}`, iso: null, done: 1, failed: 0, margin: i }))
    expect(rankCountries(rows)).toHaveLength(TOP_COUNTRIES)
  })
})

describe('order feed services', () => {
  it('gives partners the same ranking as the owner, margins included', () => {
    const feed = createMockOrderFeed(DEFAULT_FEED_QUERY, new Date('2026-11-30T05:00:00Z'))
    expect(feed.services.length).toBeGreaterThan(0)
    expect(feed.countries.length).toBeGreaterThan(0)
    const partner = orderFeedForViewer(feed, 'partner')
    expect(partner.services).toEqual(feed.services)
    expect(partner.countries).toEqual(feed.countries)
  })
})
