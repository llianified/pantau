import { maskEmail, maskPhone } from '@/lib/mask'
import {
  FEED_LIMIT,
  type FeedOrder,
  type FeedQuery,
  type OrderFeed,
  type OrderSource,
  type OrderStatus,
  type SourceSummary,
  startOfTodayInJakarta,
} from '@/lib/order-types'

const SLOT_MS = 3 * 60 * 1000
const SLOTS = 420
const ACTIVE_MS = 20 * 60 * 1000

const SERVICES = ['WhatsApp', 'Telegram', 'Shopee', 'Gojek', 'TikTok', 'Google', 'Instagram', 'Grab', 'Facebook', 'DANA']
const COUNTRIES = [
  { name: 'Indonesia', iso: 'ID', dial: '62' },
  { name: 'Vietnam', iso: 'VN', dial: '84' },
  { name: 'Filipina', iso: 'PH', dial: '63' },
  { name: 'Malaysia', iso: 'MY', dial: '60' },
  { name: 'Thailand', iso: 'TH', dial: '66' },
]
const PROVIDERS: Record<OrderSource, string[]> = {
  ping: ['SMSBower', '5SIM', 'Hero-SMS'],
  nokosly: ['5SIM', 'SMS-Hub', 'Hero-SMS'],
}
const USERS = ['rizky.pratama', 'dewi.ayu', 'agus77', 'nanda', 'putri.kirana', 'fajar.s', 'bimo', 'sinta.m', 'yoga', 'laras']
const DOMAINS = ['gmail.com', 'yahoo.co.id', 'outlook.com']
const PING_RAW: Record<OrderStatus, string> = {
  aktif: 'active',
  kode: 'code_received',
  selesai: 'completed',
  batal: 'expired',
  gagal: 'failed_upstream',
}
const NOKOSLY_RAW: Record<OrderStatus, string> = {
  aktif: 'waiting',
  kode: 'received',
  selesai: 'done',
  batal: 'cancelled',
  gagal: 'failed',
}

// Stable pseudo-random value in [0, 1) per slot, so rows don't change between refreshes.
function seeded(slot: number, salt: number) {
  let hash = 2166136261 ^ salt
  for (const char of String(slot)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return ((hash >>> 0) % 10_000) / 10_000
}

function pick<T>(list: readonly T[], slot: number, salt: number) {
  return list[Math.floor(seeded(slot, salt) * list.length)]
}

function mockOrder(slot: number, now: number): FeedOrder | null {
  if (seeded(slot, 1) < 0.25) return null
  const created = slot * SLOT_MS + Math.floor(seeded(slot, 2) * SLOT_MS)
  if (created > now) return null

  const source: OrderSource = seeded(slot, 3) < 0.68 ? 'ping' : 'nokosly'
  const age = now - created
  const roll = seeded(slot, 4)
  const status: OrderStatus =
    age < ACTIVE_MS
      ? roll < 0.6
        ? 'aktif'
        : 'kode'
      : roll < 0.72
        ? 'selesai'
        : roll < 0.93
          ? 'batal'
          : 'gagal'

  const country = pick(COUNTRIES, slot, 5)
  const price = Math.round((2_500 + seeded(slot, 6) * 12_000) / 100) * 100
  const cost = price * (0.55 + seeded(slot, 7) * 0.3)
  const issueRoll = seeded(slot, 8)
  const issue =
    issueRoll < 0.035
      ? source === 'ping'
        ? 'reconcile'
        : 'komplain'
      : issueRoll < 0.06 && source === 'nokosly'
        ? 'provider error'
        : null
  const phone = `${country.dial}8${[9, 14, 15]
    .map((salt) => String(Math.floor(seeded(slot, salt) * 1000)).padStart(3, '0'))
    .join('')}`
  const email = `${pick(USERS, slot, 10)}@${pick(DOMAINS, slot, 11)}`

  return {
    id: `${source === 'ping' ? 'pg' : 'nk'}_${slot.toString(36)}`,
    source,
    createdAt: new Date(created).toISOString(),
    service: pick(SERVICES, slot, 12),
    country: country.name,
    countryIso: country.iso,
    provider: pick(PROVIDERS[source], slot, 13),
    user: maskEmail(email),
    phone: status === 'gagal' ? null : maskPhone(phone),
    price,
    margin: status === 'selesai' ? Math.round(price - cost) : null,
    status,
    rawStatus: (source === 'ping' ? PING_RAW : NOKOSLY_RAW)[status],
    issue,
    href: null,
  }
}

function matches(order: FeedOrder, query: FeedQuery) {
  if (query.source !== 'semua' && order.source !== query.source) return false
  switch (query.status) {
    case 'semua':
      return true
    case 'masalah':
      return order.issue !== null
    case 'aktif':
      return order.status === 'aktif' || order.status === 'kode'
    default:
      return order.status === query.status
  }
}

function summarize(orders: FeedOrder[], source: OrderSource, start: number): SourceSummary {
  const own = orders.filter((o) => o.source === source)
  const today = own.filter((o) => Date.parse(o.createdAt) >= start)
  const done = today.filter((o) => o.status === 'selesai')
  return {
    orders: today.length,
    done: done.length,
    margin: done.reduce((sum, o) => sum + (o.margin ?? 0), 0),
    active: own.filter((o) => o.status === 'aktif' || o.status === 'kode').length,
    issues: own.filter((o) => o.issue !== null).length,
  }
}

export function createMockOrderFeed(query: FeedQuery, now = new Date()): OrderFeed {
  const nowMs = now.getTime()
  const current = Math.floor(nowMs / SLOT_MS)
  const all: FeedOrder[] = []
  for (let slot = current; slot > current - SLOTS; slot--) {
    const order = mockOrder(slot, nowMs)
    if (order) all.push(order)
  }

  const start = startOfTodayInJakarta(now).getTime()
  return {
    generatedAt: now.toISOString(),
    query,
    orders: all.filter((o) => matches(o, query)).slice(0, FEED_LIMIT),
    summary: { ping: summarize(all, 'ping', start), nokosly: summarize(all, 'nokosly', start) },
    errors: {},
  }
}
