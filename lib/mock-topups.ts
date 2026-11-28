import { maskEmail } from '@/lib/mask'
import { type OrderSource, startOfTodayInJakarta } from '@/lib/order-types'
import {
  type FeedTopup,
  TOPUP_LIMIT,
  type TopupFeed,
  type TopupQuery,
  type TopupStatus,
  type TopupSummary,
} from '@/lib/topup-types'

const SLOT_MS = 5 * 60 * 1000
const SLOTS = 300
const PENDING_MS = 15 * 60 * 1000

const AMOUNTS = [10_000, 20_000, 20_000, 25_000, 50_000, 50_000, 50_000, 100_000, 100_000, 200_000, 500_000]
const PING_BONUS: Record<number, number> = { 50_000: 1_000, 100_000: 3_000, 200_000: 8_000, 500_000: 25_000 }
const USERS = ['rizky.pratama', 'dewi.ayu', 'agus77', 'nanda', 'putri.kirana', 'fajar.s', 'bimo', 'sinta.m', 'yoga', 'laras']
const DOMAINS = ['gmail.com', 'yahoo.co.id', 'outlook.com']
const PING_RAW: Record<TopupStatus, string> = { menunggu: 'pending', lunas: 'paid', batal: 'expired', gagal: 'failed' }
const NOKOSLY_RAW: Record<TopupStatus, string> = { menunggu: 'pending', lunas: 'paid', batal: 'expired', gagal: 'failed' }

// Stable pseudo-random value in [0, 1) per slot, so rows don't change between refreshes.
function seeded(slot: number, salt: number) {
  let hash = 2166136261 ^ (salt * 7919)
  for (const char of String(slot)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return ((hash >>> 0) % 10_000) / 10_000
}

function pick<T>(list: readonly T[], slot: number, salt: number) {
  return list[Math.floor(seeded(slot, salt) * list.length)]
}

function mockTopup(slot: number, now: number): FeedTopup | null {
  if (seeded(slot, 1) < 0.45) return null
  const created = slot * SLOT_MS + Math.floor(seeded(slot, 2) * SLOT_MS)
  if (created > now) return null

  const source: OrderSource = seeded(slot, 3) < 0.62 ? 'ping' : 'nokosly'
  const age = now - created
  const roll = seeded(slot, 4)
  const status: TopupStatus =
    age < PENDING_MS
      ? roll < 0.55
        ? 'menunggu'
        : 'lunas'
      : roll < 0.78
        ? 'lunas'
        : roll < 0.96
          ? 'batal'
          : 'gagal'

  const credited = pick(AMOUNTS, slot, 5)
  const fee = Math.round(credited * 0.007)
  const unique = Math.floor(seeded(slot, 6) * 900) + 1
  const paid = credited + fee + unique
  const paidAt = status === 'lunas' ? new Date(created + 30_000 + seeded(slot, 7) * 240_000).toISOString() : null

  const issueRoll = seeded(slot, 8)
  const issue =
    source === 'ping'
      ? status === 'batal' && issueRoll < 0.12
        ? 'bayar telat'
        : status === 'lunas' && issueRoll < 0.03
          ? 'review'
          : null
      : status === 'lunas' && issueRoll < 0.04
        ? 'tidak cocok'
        : null

  const settledRoll = seeded(slot, 9)
  const settledBy =
    source === 'nokosly' && status === 'lunas'
      ? settledRoll < 0.85
        ? 'webhook'
        : settledRoll < 0.96
          ? 'check'
          : 'manual'
      : null

  const id = slot.toString(36)
  return {
    id: `${source === 'ping' ? 'pay' : 'tp'}_${id}`,
    source,
    createdAt: new Date(created).toISOString(),
    paidAt,
    user: maskEmail(`${pick(USERS, slot, 10)}@${pick(DOMAINS, slot, 11)}`),
    reference: source === 'ping' ? `PING-${id.toUpperCase()}` : `NKS${id.toUpperCase()}`,
    paid,
    credited,
    bonus: source === 'ping' ? (PING_BONUS[credited] ?? 0) : null,
    status,
    rawStatus: (source === 'ping' ? PING_RAW : NOKOSLY_RAW)[status],
    settledBy,
    issue,
    href: null,
  }
}

function matches(topup: FeedTopup, query: TopupQuery) {
  if (query.source !== 'semua' && topup.source !== query.source) return false
  if (query.status === 'semua') return true
  if (query.status === 'masalah') return topup.issue !== null
  return topup.status === query.status
}

function summarize(topups: FeedTopup[], source: OrderSource, start: number): TopupSummary {
  const own = topups.filter((t) => t.source === source)
  const paidToday = own.filter((t) => t.paidAt !== null && Date.parse(t.paidAt) >= start)
  return {
    created: own.filter((t) => Date.parse(t.createdAt) >= start).length,
    paid: paidToday.length,
    amount: paidToday.reduce((sum, t) => sum + t.paid, 0),
    bonus: source === 'ping' ? paidToday.reduce((sum, t) => sum + (t.bonus ?? 0), 0) : null,
    pending: own.filter((t) => t.status === 'menunggu').length,
    issues: own.filter((t) => t.issue !== null).length,
  }
}

export function createMockTopupFeed(query: TopupQuery, now = new Date()): TopupFeed {
  const nowMs = now.getTime()
  const current = Math.floor(nowMs / SLOT_MS)
  const all: FeedTopup[] = []
  for (let slot = current; slot > current - SLOTS; slot--) {
    const topup = mockTopup(slot, nowMs)
    if (topup) all.push(topup)
  }

  const start = startOfTodayInJakarta(now).getTime()
  return {
    generatedAt: now.toISOString(),
    query,
    topups: all.filter((t) => matches(t, query)).slice(0, TOPUP_LIMIT),
    summary: { ping: summarize(all, 'ping', start), nokosly: summarize(all, 'nokosly', start) },
    errors: {},
  }
}
