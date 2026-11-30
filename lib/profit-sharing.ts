import { config } from '@/lib/config'
import { nokoslyDb, pingDb } from '@/lib/db'
import { addDays } from '@/lib/format'
import { sharingNotes } from '@/lib/profit-sharing-notes'
import type { ProfitSharing, SharingPartner, SharingWeek } from '@/lib/profit-sharing-types'
import { loadNokoslyWeeklyProfit, loadPingWeeklyMarginByProvider } from '@/lib/queries.mjs'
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

/**
 * The part of one app's weekly net profit earned through the deposit accounts: their own order margin, minus a cut of the
 * app-wide deductions (promos, refunds, estimated costs) equal to their part of that week's profitable margin.
 * With no profitable margin anywhere the manager absorbs the deductions, while a loss on the deposit accounts' own orders stays theirs.
 */
function heldProfit(margin: HeldMargin, net: number) {
  const deductions = margin.held + margin.other - net
  const profitable = Math.max(margin.held, 0) + Math.max(margin.other, 0)
  const weight = profitable > 0 ? Math.max(margin.held, 0) / profitable : 0
  return margin.held - deductions * weight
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

async function loadNokoslyWeeks(fromWeek: string): Promise<{ margins: ProviderWeekRow[]; promotions: WeekRow[] }> {
  if (!process.env.NOKOSLY_DATABASE_URL) throw new ProfitSharingSetupError('Isi NOKOSLY_DATABASE_URL di Vars')
  const from = new Date(`${fromWeek}T00:00:00+07:00`)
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
async function loadPingMargins(fromWeek: string): Promise<ProviderWeekRow[]> {
  if (!process.env.PING_DATABASE_URL) throw new ProfitSharingSetupError('Isi PING_DATABASE_URL di Vars')
  const from = new Date(`${fromWeek}T00:00:00+07:00`)
  return (await loadPingWeeklyMarginByProvider(pingDb(), from).catch((error: Error & { code?: string }) => {
    if (error.code === '42501') {
      throw new ProfitSharingSetupError(`Role PING_DATABASE_URL belum boleh membaca tabel orders: ${error.message}`)
    }
    throw new Error(`Gagal baca DB Ping: ${error.message}`)
  })) as ProviderWeekRow[]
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
      profit: { total: 0, ping: 0, nokosly: 0, thisWeek: 0 },
      totals: { sharePercent: 0, share: 0, paid: 0, unpaid: 0, thisWeek: 0 },
      pool: null,
      fxRate: config.fallbackFxRate,
      partners: [],
      weeks: [],
    }
  }

  const startWeek = mondayOf(ping.start_date)
  const currentWeek = mondayOf(wibToday(now))
  const [nokoslyRows, pingRows, { working, fxRate }] = await Promise.all([
    loadNokoslyWeeks(startWeek),
    loadPingMargins(startWeek),
    loadProviderPool(),
  ])

  const pingNet = new Map(policy.weeks.map((week) => [week.week, Number(week.profitIdr)]))
  const pingMargins = marginsByWeek(pingRows)
  const nokoslyMargins = marginsByWeek(nokoslyRows.margins)
  const nokoslyPromotions = new Map<string, number>()
  for (const row of nokoslyRows.promotions) nokoslyPromotions.set(row.week, (nokoslyPromotions.get(row.week) ?? 0) + row.value)

  const allWeeks = new Set([...pingNet.keys(), ...pingMargins.keys(), ...nokoslyMargins.keys(), ...nokoslyPromotions.keys()])

  let cumulative = 0
  let pingTotal = 0
  let nokoslyTotal = 0
  const weeks: SharingWeek[] = [...allWeeks]
    .filter((week) => week >= startWeek && week <= currentWeek)
    .sort((a, b) => a.localeCompare(b))
    .map((week) => {
      const current = week === currentWeek
      const pingMargin = pingMargins.get(week) ?? NO_MARGIN
      const nokoslyMargin = nokoslyMargins.get(week) ?? NO_MARGIN
      const pingProfit = Math.round(heldProfit(pingMargin, pingNet.get(week) ?? 0))
      const nokoslyNet = nokoslyMargin.held + nokoslyMargin.other - (nokoslyPromotions.get(week) ?? 0)
      const nokoslyProfit = Math.round(heldProfit(nokoslyMargin, nokoslyNet))
      const total = pingProfit + nokoslyProfit
      // Same rule as ping: the running week counts, so shares grow with every completed order.
      cumulative += total
      pingTotal += pingProfit
      nokoslyTotal += nokoslyProfit
      return { week, current, ping: pingProfit, nokosly: nokoslyProfit, profit: total, cumulative }
    })

  const running = weeks.find((week) => week.current)?.profit ?? 0
  // Split over every allocation, manager included, so the rounding remainder lands where ping puts it.
  const shares = policy.allocations.map((partner) => partner.shareBps)
  const shared = splitByBps(cumulative, shares)
  const runningShared = splitByBps(running, shares)

  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
  const deposits = policy.allocations.map((partner) => partner.capitalCents)
  const startUsd = deposits.every((cents): cents is number => typeof cents === 'number') ? sum(deposits) / 100 : 0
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
    profit: {
      total: cumulative,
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
