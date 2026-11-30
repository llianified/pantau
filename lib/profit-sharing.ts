import { config } from '@/lib/config'
import { nokoslyDb, pingDb } from '@/lib/db'
import { addDays } from '@/lib/format'
import { sharingNotes } from '@/lib/profit-sharing-notes'
import type { ProfitSharing, SharingPartner, SharingWeek } from '@/lib/profit-sharing-types'
import {
  loadNokoslyOrderCosts,
  loadNokoslyWeeklyProfit,
  loadPingOrderCosts,
  loadPingWeeklyMarginByProvider,
} from '@/lib/queries.mjs'
import { getStats, providerKey, providerLabel } from '@/lib/stats'

export const PROFIT_SHARING_ENV_KEYS = ['PING_ADMIN_URL', 'PING_PROFIT_SHARING_TOKEN', 'PING_DATABASE_URL', 'NOKOSLY_DATABASE_URL'] as const

export function missingProfitSharingEnv(): string[] {
  return PROFIT_SHARING_ENV_KEYS.filter((key) => !process.env[key])
}

/** Setup problems (missing vars, wrong or absent token) that retrying cannot fix until someone changes the config. */
export class ProfitSharingSetupError extends Error {
  readonly setup = true
}

type Allocation = {
  id: string
  name: string
  /** Missing on older Ping deploys, where every allocation was treated as a partner. */
  role?: 'manager' | 'partner'
  capitalCents?: number
  shareBps: number
  shareIdr: string
  paidIdr: string
  unpaidIdr: string
  runningEstimateIdr: string
}

/** Shape of `data` in ping's GET /api/partner/profit-sharing (version 1). Amounts arrive as rupiah strings. */
type PingAnswer = {
  version: 1
  generated_at: string
  enabled: boolean
  start_date: string
  notes: string[]
  result: {
    completedWeeks: number
    weeks: { week: string; current: boolean; profitIdr: string; cumulativeIdr: string }[]
    totals: { profitIdr: string; sharedIdr: string; paidIdr: string; unpaidIdr: string; runningEstimateIdr: string }
    allocations: Allocation[]
  } | null
}

type WeekRow = { week: string; value: number }
type ProviderWeekRow = WeekRow & { provider: string }
type HeldMargin = { held: number; other: number }

const BPS = 10_000
const NO_MARGIN: HeldMargin = { held: 0, other: 0 }

/** Only orders bought through the accounts the deposits went into are shared; other providers run on the manager's money alone. */
const heldProviders = new Set(config.sharingProviders.map(providerKey))
const heldLabels = config.sharingProviders.map(providerLabel)
const NOTES = sharingNotes(heldLabels.join(' + '))

function marginsByWeek(rows: ProviderWeekRow[]) {
  const byWeek = new Map<string, HeldMargin>()
  for (const row of rows) {
    const entry = byWeek.get(row.week) ?? { held: 0, other: 0 }
    if (heldProviders.has(providerKey(row.provider))) entry.held += row.value
    else entry.other += row.value
    byWeek.set(row.week, entry)
  }
  return byWeek
}

/** Monday (YYYY-MM-DD) of the WIB week containing the given WIB day, matching Postgres date_trunc('week'). */
function mondayOf(isoDay: string) {
  const weekday = new Date(`${isoDay}T00:00:00Z`).getUTCDay()
  return addDays(isoDay, -((weekday + 6) % 7))
}

function wibToday(now: Date) {
  return new Date(now.getTime() + 7 * 3_600_000).toISOString().slice(0, 10)
}

/** Same rule as ping: losses are never split, and the rounding remainder goes to the largest share. */
function splitByBps(amount: number, shares: number[]) {
  const positive = Math.max(Math.trunc(amount), 0)
  const parts = shares.map((share) => Math.floor((positive * share) / BPS))
  if (parts.length > 0) {
    const largest = shares.reduce((best, share, index) => (share > shares[best] ? index : best), 0)
    parts[largest] += positive - parts.reduce((sum, part) => sum + part, 0)
  }
  return parts
}

async function fetchPing(): Promise<PingAnswer> {
  const base = process.env.PING_ADMIN_URL
  const token = process.env.PING_PROFIT_SHARING_TOKEN
  if (!base || !token) throw new ProfitSharingSetupError(`Isi ${missingProfitSharingEnv().join(' + ')} di Vars`)

  const response = await fetch(new URL('/api/partner/profit-sharing', base), {
    headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  }).catch((error: Error) => {
    throw new Error(`Gagal menghubungi Ping: ${error.message}`)
  })
  if (response.status === 401) {
    throw new ProfitSharingSetupError('Token bagi hasil ditolak Ping. Samakan PING_PROFIT_SHARING_TOKEN dengan PROFIT_SHARING_SHARE_TOKEN di Ping.')
  }
  if (response.status === 404) {
    throw new ProfitSharingSetupError(
      'Ping belum membuka data bagi hasil: isi PROFIT_SHARING_SHARE_TOKEN di project Ping lalu redeploy Ping.',
    )
  }
  if (!response.ok) throw new Error(`Ping menjawab ${response.status}`)
  return unwrapPing(await response.json())
}

/** Ping's apiHandler wraps every answer as { ok: true, data }; reading the envelope itself made `enabled` look false. */
function unwrapPing(body: unknown): PingAnswer {
  const answer = body && typeof body === 'object' && 'data' in body ? (body as { data: unknown }).data : body
  if (!answer || typeof answer !== 'object' || (answer as { version?: unknown }).version !== 1) {
    throw new Error('Format jawaban Ping tidak dikenali (butuh version 1).')
  }
  return answer as PingAnswer
}

async function loadNokoslyWeeks(fromDate: string): Promise<{ margins: ProviderWeekRow[]; promotions: WeekRow[] }> {
  if (!process.env.NOKOSLY_DATABASE_URL) throw new ProfitSharingSetupError('Isi NOKOSLY_DATABASE_URL di Vars')
  const from = new Date(`${fromDate}T00:00:00+07:00`)
  return (await loadNokoslyWeeklyProfit(nokoslyDb(), from).catch((error: Error & { code?: string }) => {
    if (error.code === '42501') {
      throw new ProfitSharingSetupError(
        `Role NOKOSLY_DATABASE_URL belum boleh membaca tabel yang dibutuhkan (orders, ledger_entries): ${error.message}`,
      )
    }
    throw new Error(`Gagal baca DB Nokosly: ${error.message}`)
  })) as { margins: ProviderWeekRow[]; promotions: WeekRow[] }
}

/** Ping reports one net profit per week for every provider together, so its order margins tell which part came through the deposit accounts. */
async function loadPingMargins(fromDate: string): Promise<ProviderWeekRow[]> {
  if (!process.env.PING_DATABASE_URL) throw new ProfitSharingSetupError('Isi PING_DATABASE_URL di Vars')
  const from = new Date(`${fromDate}T00:00:00+07:00`)
  return (await loadPingWeeklyMarginByProvider(pingDb(), from).catch((error: Error & { code?: string }) => {
    if (error.code === '42501') {
      throw new ProfitSharingSetupError(`Role PING_DATABASE_URL belum boleh membaca tabel orders: ${error.message}`)
    }
    throw new Error(`Gagal baca DB Ping: ${error.message}`)
  })) as ProviderWeekRow[]
}

type OrderCost = { at: Date; costUsd: number; margin: number }

async function loadHeldOrderCosts(fromDate: string, fxRate: number): Promise<OrderCost[]> {
  const from = new Date(`${fromDate}T00:00:00+07:00`)
  const [pingRows, nokoslyRows] = (await Promise.all([
    loadPingOrderCosts(pingDb(), from),
    loadNokoslyOrderCosts(nokoslyDb(), from),
  ]).catch((error: Error) => {
    throw new Error(`Gagal baca biaya order: ${error.message}`)
  })) as [
    { at: string | Date; provider: string; cost_usd: number; margin: number }[],
    { at: string | Date; provider: string; cost_idr: number; margin: number }[],
  ]
  const held = (provider: string) => heldProviders.has(providerKey(provider))
  return [
    ...pingRows.filter((row) => held(row.provider)).map((row) => ({ at: new Date(row.at), costUsd: row.cost_usd, margin: row.margin })),
    ...nokoslyRows
      .filter((row) => held(row.provider))
      .map((row) => ({ at: new Date(row.at), costUsd: row.cost_idr / fxRate, margin: row.margin })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime())
}

/**
 * The deposits (manager + friends) are spent order by order; only the margin of orders paid from them is shared.
 * Once their combined cost passes the deposits, later profit ran on refills from the manager's sales and stays with the manager,
 * so a friend earns from their own money once instead of from every refill after it. A new deposit raises the capacity again.
 */
function spendDown(orders: OrderCost[], capacityUsd: number, runningFrom: Date) {
  let usedUsd = 0
  let paidUsd = 0
  let covered = 0
  let coveredRunning = 0
  for (const order of orders) {
    const room = Math.max(capacityUsd - usedUsd, 0)
    const fraction = order.costUsd > 0 ? Math.min(room, order.costUsd) / order.costUsd : room > 0 ? 1 : 0
    covered += order.margin * fraction
    if (order.at >= runningFrom) coveredRunning += order.margin * fraction
    paidUsd += Math.max(order.costUsd, 0) * fraction
    usedUsd += Math.max(order.costUsd, 0)
  }
  return {
    usedUsd,
    covered: Math.round(covered),
    coveredRunning: Math.round(coveredRunning),
    profitPerUsd: paidUsd > 0 ? covered / paidUsd : null,
  }
}

/**
 * Only the accounts the deposits went into; a balance on any other provider is the manager's alone and would mask a drained pool.
 * Optional: without a fresh reading only the working-balance meter disappears, the split still works.
 */
async function loadProviderPool(): Promise<{
  working: { usd: number; checkedAt: string; providers: string[] } | null
  fxRate: number
}> {
  try {
    const stats = await getStats()
    const wanted = new Set(config.sharingProviders.map(providerKey))
    const held = stats.providers.filter((provider) => wanted.has(provider.id))
    if (held.length === 0) return { working: null, fxRate: stats.fxRate }
    return {
      working: {
        usd: held.reduce((total, provider) => total + provider.usd, 0),
        checkedAt: held.map((provider) => provider.observedAt).sort()[0],
        providers: held.map((provider) => provider.name),
      },
      fxRate: stats.fxRate,
    }
  } catch (error) {
    console.warn('[bagi-hasil] provider balance unavailable:', (error as Error).message)
    return { working: null, fxRate: config.fallbackFxRate }
  }
}

/** Weekly numbers do not need second-level freshness; one shared result keeps polling tabs from re-aggregating Ping and Nokosly. */
const CACHE_MS = 30_000
let cached: { at: number; value: Promise<ProfitSharing> } | null = null

export function getProfitSharing(now = new Date()): Promise<ProfitSharing> {
  if (cached && now.getTime() - cached.at < CACHE_MS) return cached.value
  const value = computeProfitSharing(now)
  const entry = { at: now.getTime(), value }
  cached = entry
  value.catch(() => {
    if (cached === entry) cached = null
  })
  return value
}

async function computeProfitSharing(now: Date): Promise<ProfitSharing> {
  const ping = await fetchPing()
  const policy = ping.result
  if (!ping.enabled || !policy) {
    return {
      generatedAt: ping.generated_at,
      enabled: false,
      startDate: ping.start_date,
      notes: NOTES,
      sharedProviders: heldLabels,
      completedWeeks: 0,
      capital: null,
      profit: { total: 0, shared: 0, ping: 0, nokosly: 0, thisWeek: 0 },
      totals: { sharePercent: 0, share: 0, paid: 0, unpaid: 0, thisWeek: 0 },
      pool: null,
      fxRate: config.fallbackFxRate,
      partners: [],
      weeks: [],
    }
  }

  const startWeek = mondayOf(ping.start_date)
  const currentWeek = mondayOf(wibToday(now))
  // Like ping, orders count from 00:00 WIB of the start date, not from the Monday of its week.
  const [nokoslyRows, pingRows, { working, fxRate }] = await Promise.all([
    loadNokoslyWeeks(ping.start_date),
    loadPingMargins(ping.start_date),
    loadProviderPool(),
  ])

  const pingMargins = marginsByWeek(pingRows)
  const nokoslyMargins = marginsByWeek(nokoslyRows.margins)

  const allWeeks = new Set([...policy.weeks.map((week) => week.week), ...pingMargins.keys(), ...nokoslyMargins.keys()])

  let cumulative = 0
  let pingTotal = 0
  let nokoslyTotal = 0
  const weeks: SharingWeek[] = [...allWeeks]
    .filter((week) => week >= startWeek && week <= currentWeek)
    .sort((a, b) => a.localeCompare(b))
    .map((week) => {
      const current = week === currentWeek
      // Only the deposit accounts' own order margin; app-wide promos and refunds stay with the manager.
      const pingProfit = Math.round((pingMargins.get(week) ?? NO_MARGIN).held)
      const nokoslyProfit = Math.round((nokoslyMargins.get(week) ?? NO_MARGIN).held)
      const total = pingProfit + nokoslyProfit
      // Same rule as ping: the running week counts, so shares grow with every completed order.
      cumulative += total
      pingTotal += pingProfit
      nokoslyTotal += nokoslyProfit
      return { week, current, ping: pingProfit, nokosly: nokoslyProfit, profit: total, cumulative }
    })

  const running = weeks.find((week) => week.current)?.profit ?? 0
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
  const deposits = policy.allocations.map((partner) => partner.capitalCents)
  const startUsd = deposits.every((cents): cents is number => typeof cents === 'number') ? sum(deposits) / 100 : 0

  // Without deposit amounts (older Ping) there is nothing to spend down, so the whole profit stays shared as before.
  let capital: ProfitSharing['capital'] = null
  let sharedProfit = cumulative
  let sharedRunning = running
  if (startUsd > 0) {
    const orders = await loadHeldOrderCosts(ping.start_date, fxRate)
    const spent = spendDown(orders, startUsd, new Date(`${currentWeek}T00:00:00+07:00`))
    sharedProfit = spent.covered
    sharedRunning = spent.coveredRunning
    capital = {
      depositUsd: startUsd,
      usedUsd: Math.min(spent.usedUsd, startUsd),
      exhausted: spent.usedUsd >= startUsd,
      profitPerUsd: spent.profitPerUsd,
    }
  }

  // Split over every allocation, manager included, so the rounding remainder lands where ping puts it.
  const shares = policy.allocations.map((partner) => partner.shareBps)
  const shared = splitByBps(sharedProfit, shares)
  const runningShared = splitByBps(sharedRunning, shares)
  const pool =
    working && startUsd > 0 ? { startUsd, nowUsd: working.usd, checkedAt: working.checkedAt, providers: working.providers } : null

  // The manager keeps their part in the business cash and the gaji page already covers it, so only friends leave here.
  const partners: SharingPartner[] = policy.allocations.flatMap((partner, index) => {
    if (partner.role === 'manager') return []
    const paid = Number(partner.paidIdr)
    const capitalUsd = typeof partner.capitalCents === 'number' ? partner.capitalCents / 100 : null
    return {
      id: partner.id,
      name: partner.name,
      capitalUsd,
      sharePercent: partner.shareBps / 100,
      share: shared[index],
      paid,
      unpaid: shared[index] - paid,
      thisWeek: runningShared[index],
    }
  })
  // One partner's overpayment must not hide another's shortfall, so only fall back to the overpaid sum when nobody is owed.
  const stillOwed = sum(partners.map((partner) => Math.max(partner.unpaid, 0)))
  const unpaidTotal = stillOwed > 0 ? stillOwed : sum(partners.map((partner) => Math.min(partner.unpaid, 0)))

  return {
    generatedAt: now.toISOString(),
    enabled: true,
    startDate: ping.start_date,
    notes: NOTES,
    sharedProviders: heldLabels,
    completedWeeks: weeks.filter((week) => !week.current).length,
    capital,
    profit: {
      total: cumulative,
      shared: sharedProfit,
      ping: Math.round(pingTotal),
      nokosly: Math.round(nokoslyTotal),
      thisWeek: running,
    },
    totals: {
      sharePercent: sum(partners.map((partner) => partner.sharePercent)),
      share: sum(partners.map((partner) => partner.share)),
      paid: sum(partners.map((partner) => partner.paid)),
      unpaid: unpaidTotal,
      thisWeek: sum(partners.map((partner) => partner.thisWeek)),
    },
    pool,
    fxRate,
    partners,
    weeks,
  }
}
