import { describe, expect, it } from 'vitest'
import { createMockOrderFeed } from '@/lib/mock-orders'
import { DEFAULT_FEED_QUERY } from '@/lib/order-types'
import { hasOddWaCode, isWhatsapp, rankWaCodes } from '@/lib/wa-code'

describe('hasOddWaCode', () => {
  it('flags a WhatsApp code shorter than 6 digits', () => {
    expect(hasOddWaCode({ service: 'WhatsApp', codeDigits: 4 })).toBe(true)
    expect(hasOddWaCode({ service: 'whatsapp ', codeDigits: 5 })).toBe(true)
    expect(hasOddWaCode({ service: 'WhatsApp Business', codeDigits: 5 })).toBe(true)
    expect(hasOddWaCode({ service: 'WhatsApp', codeDigits: 0 })).toBe(true)
  })

  it('leaves a 6-digit or longer WhatsApp code and an order without a code alone', () => {
    expect(hasOddWaCode({ service: 'WhatsApp', codeDigits: 6 })).toBe(false)
    expect(hasOddWaCode({ service: 'WhatsApp Business', codeDigits: 8 })).toBe(false)
    expect(hasOddWaCode({ service: 'WhatsApp', codeDigits: null })).toBe(false)
  })

  it('never flags other services, which legitimately send 4 or 5 digits', () => {
    expect(hasOddWaCode({ service: 'Gojek', codeDigits: 4 })).toBe(false)
    expect(hasOddWaCode({ service: 'Telegram', codeDigits: 5 })).toBe(false)
    expect(isWhatsapp('Telegram')).toBe(false)
  })
})

describe('rankWaCodes', () => {
  it('merges one provider per project and puts the most odd codes first', () => {
    const ranked = rankWaCodes([
      { source: 'ping', provider: 'SMSBower', codes: 30, odd: 1 },
      { source: 'ping', provider: '5SIM', codes: 12, odd: 0 },
      { source: 'nokosly', provider: 'SMSBower', codes: 4, odd: 2 },
      { source: 'ping', provider: 'smsbower ', codes: 2, odd: 1 },
      { source: 'nokosly', provider: 'Hero-SMS', codes: 0, odd: 0 },
    ])
    expect(ranked).toEqual([
      { source: 'ping', provider: 'SMSBower', codes: 32, odd: 2 },
      { source: 'nokosly', provider: 'SMSBower', codes: 4, odd: 2 },
      { source: 'ping', provider: '5SIM', codes: 12, odd: 0 },
    ])
  })
})

describe('mock feed', () => {
  it('counts the odd WhatsApp codes of today the rows show', () => {
    const now = new Date('2026-12-03T09:00:00Z')
    const feed = createMockOrderFeed(DEFAULT_FEED_QUERY, now)
    const odd = feed.waCodes.reduce((sum, row) => sum + row.odd, 0)
    expect(odd).toBeGreaterThan(0)
    for (const order of feed.orders) {
      if (hasOddWaCode(order)) expect(order.codeAt).not.toBeNull()
      if (order.codeAt === null) expect(order.codeDigits).toBeNull()
    }
  })
})
