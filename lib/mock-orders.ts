import { maskEmail, maskPhone } from '@/lib/mask'
import { type HourRow, hourInJakarta, mergeHours } from '@/lib/order-hours'
import { rankCountries, rankServices } from '@/lib/order-services'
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
import { hasOddWaCode, isWhatsapp, rankWaCodes, WA_CODE_DIGITS } from '@/lib/wa-code'

const SLOT_MS = 3 * 60 * 1000
const SLOTS = 420
const ACTIVE_MS = 20 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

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
// Services that legitimately send fewer digits than 6; WhatsApp sometimes gets a cut or stray 4- or 5-digit code.
const SHORT_CODES: Record<string, number> = { Telegram: 5, Gojek: 4, DANA: 4, Grab: 4 }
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

  const expiresAt = created + ACTIVE_MS
  const codeDelay = 12_000 + seeded(slot, 17) * 5 * 60_000
  const codeAt =
    status === 'kode' ? created + Math.min(codeDelay, age * 0.8) : status === 'selesai' ? created + codeDelay : null
  const expired = seeded(slot, 19) < 0.55
  const closedAt =
    status === 'selesai' && codeAt !== null
      ? codeAt + 4_000 + seeded(slot, 18) * 150_000
      : status === 'batal'
        ? expired
          ? expiresAt
          : created + 45_000 + seeded(slot, 18) * 9 * 60_000
        : status === 'gagal'
          ? created + 1_500 + seeded(slot, 18) * 25_000
          : null
  const fxRate = Math.round(16_250 + seeded(slot, 16) * 450)
  const refunded =
    status === 'batal' || status === 'gagal' || (status === 'selesai' && issue === 'komplain') ? price : 0
  const rawStatus =
    status === 'batal' && !expired ? 'cancelled' : (source === 'ping' ? PING_RAW : NOKOSLY_RAW)[status]
  const service = pick(SERVICES, slot, 12)
  const digitRoll = seeded(slot, 20)
  const codeDigits =
    codeAt === null
      ? null
      : isWhatsapp(service)
        ? digitRoll < 0.15
          ? 4
          : digitRoll < 0.19
            ? 5
            : WA_CODE_DIGITS
        : (SHORT_CODES[service] ?? WA_CODE_DIGITS)

  return {
    id: `${source === 'ping' ? 'pg' : 'nk'}_${slot.toString(36)}`,
    source,
    createdAt: new Date(created).toISOString(),
    service,
    country: country.name,
    countryIso: country.iso,
    provider: pick(PROVIDERS[source], slot, 13),
    user: maskEmail(email),
    phone: status === 'gagal' ? null : maskPhone(phone),
    price,
    margin: status === 'selesai' ? Math.round(price - cost) : null,
    status,
    rawStatus,
    issue,
    href: `#admin/${source}/${slot.toString(36)}`,
    codeAt: codeAt === null ? null : new Date(codeAt).toISOString(),
    codeDigits,
    closedAt: closedAt === null ? null : new Date(closedAt).toISOString(),
    expiresAt: new Date(expiresAt).toISOString(),
    refunded,
    cost: Math.round(cost),
    costUsd: Math.round((cost / fxRate) * 10_000) / 10_000,
    fxRate,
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

function isEnded(order: FeedOrder) {
  return order.status === 'batal' || order.status === 'gagal'
}

// The feed looks back only SLOTS, so the hours walk their own slots back to the start of yesterday.
function mockHours(nowMs: number, start: number) {
  const from = start - DAY_MS
  const rows: HourRow[] = []
  for (let slot = Math.floor(nowMs / SLOT_MS); (slot + 1) * SLOT_MS > from; slot--) {
    const order = mockOrder(slot, nowMs)
    if (!order) continue
    const created = Date.parse(order.createdAt)
    if (created < from) continue
    const today = created >= start
    rows.push({
      hour: hourInJakarta(created),
      orders: today ? 1 : 0,
      done: today && order.status === 'selesai' ? 1 : 0,
      failed: today && isEnded(order) ? 1 : 0,
      yesterday: today ? 0 : 1,
      yesterdaySoFar: !today && created < nowMs - DAY_MS ? 1 : 0,
    })
  }
  return mergeHours(rows)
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
  const today = all.filter((o) => Date.parse(o.createdAt) >= start)
  const tally = (o: FeedOrder) => ({
    done: o.status === 'selesai' ? 1 : 0,
    failed: isEnded(o) ? 1 : 0,
    margin: o.margin ?? 0,
  })
  return {
    generatedAt: now.toISOString(),
    query,
    orders: all.filter((o) => matches(o, query)).slice(0, FEED_LIMIT),
    summary: { ping: summarize(all, 'ping', start), nokosly: summarize(all, 'nokosly', start) },
    services: rankServices(today.map((o) => ({ service: o.service, ...tally(o) }))),
    countries: rankCountries(today.map((o) => ({ country: o.country, iso: o.countryIso, ...tally(o) }))),
    ...mockHours(nowMs, start),
    waCodes: rankWaCodes(
      today
        .filter((o) => o.codeDigits !== null && isWhatsapp(o.service))
        .map((o) => ({ source: o.source, provider: o.provider, codes: 1, odd: hasOddWaCode(o) ? 1 : 0 })),
    ),
    errors: {},
  }
}
