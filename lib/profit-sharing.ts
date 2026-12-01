import { config } from '@/lib/config'
import { nokoslyDb, pingDb } from '@/lib/db'
import { sharingNotes } from '@/lib/profit-sharing-notes'
import { computeProfitSharing, wibStartMs, type SharingInvestor, type SharingOrder } from '@/lib/profit-sharing-calc'
import type { ProfitSharing } from '@/lib/profit-sharing-types'
import { loadNokoslyOrderCosts, loadPingOrderCosts } from '@/lib/queries.mjs'
import type { Role } from '@/lib/session'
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
  role?: 'manager' | 'partner'
  /** The friend's deposit counted as of today (WIB). */
  capitalCents?: number
  /** WIB day the deposit joined; older Ping deploys leave it out, so the start date stands in. */
  depositDate?: string
  /** Commission rate in basis points. */
  shareBps: number
  /** The friend's money held outside the deposit account, in USD; older Ping deploys leave it out, which means none. */
  heldUsd?: number
  /** `heldUsd` in rupiah at its purchase rate, owed back without commission; absent on older Ping deploys. */
  heldIdr?: string
  /** Only sent by Ping's investment model; its absence means Ping still runs the old profit split. */
  principalIdr?: string
  paidIdr: string
}

/** Shape of `data` in ping's GET /api/partner/profit-sharing (version 1). Amounts arrive as rupiah strings. */
type PingAnswer = {
  version: 1
  generated_at: string
  enabled: boolean
  start_date: string
  notes: string[]
  result: { allocations: Allocation[] } | null
}

/** Only orders bought through the accounts the deposits went into spend the friends' capital; other providers run on the manager's money. */
const heldProviders = new Set(config.sharingProviders.map(providerKey))
const heldLabels = config.sharingProviders.map(providerLabel)
const NOTES = sharingNotes(heldLabels.join(' + '))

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

function dbError(app: string, error: Error & { code?: string }) {
  if (error.code === '42501') return new ProfitSharingSetupError(`Role ${app}_DATABASE_URL belum boleh membaca tabel orders: ${error.message}`)
  return new Error(`Gagal baca DB ${app === 'PING' ? 'Ping' : 'Nokosly'}: ${error.message}`)
}

type PingCostRow = { at: string | Date; provider: string; cost_usd: string | null; fx_rate: string | null; price_idr: number; refunded_idr: number }
type NokoslyCostRow = { at: string | Date; provider: string; cost_usd: string | null; fx_rate: string | null; price_idr: number; refunded: boolean }

/** Completed deposit-account orders of both apps since `fromDate` 00:00 WIB. Ones without a cost are kept, to be counted as uncosted. */
async function loadHeldOrders(fromDate: string): Promise<SharingOrder[]> {
  if (!process.env.PING_DATABASE_URL) throw new ProfitSharingSetupError('Isi PING_DATABASE_URL di Vars')
  if (!process.env.NOKOSLY_DATABASE_URL) throw new ProfitSharingSetupError('Isi NOKOSLY_DATABASE_URL di Vars')
  const from = new Date(wibStartMs(fromDate))
  const [pingRows, nokoslyRows] = (await Promise.all([
    loadPingOrderCosts(pingDb(), from).catch((error: Error) => {
      throw dbError('PING', error)
    }),
    loadNokoslyOrderCosts(nokoslyDb(), from).catch((error: Error) => {
      throw dbError('NOKOSLY', error)
    }),
  ])) as [PingCostRow[], NokoslyCostRow[]]
  const held = (provider: string) => heldProviders.has(providerKey(provider))
  return [
    ...pingRows.filter((row) => held(row.provider)).map((row): SharingOrder => ({
      at: new Date(row.at).getTime(),
      source: 'ping',
      costUsd: row.cost_usd,
      fxRate: row.fx_rate,
      priceIdr: Number(row.price_idr),
      refundedIdr: Number(row.refunded_idr),
    })),
    ...nokoslyRows.filter((row) => held(row.provider)).map((row): SharingOrder => ({
      at: new Date(row.at).getTime(),
      source: 'nokosly',
      costUsd: row.cost_usd,
      fxRate: row.fx_rate,
      priceIdr: Number(row.price_idr),
      refundedIdr: row.refunded ? Number(row.price_idr) : 0,
    })),
  ]
}

/** Today's rate for pricing unspent capital; without a fresh reading the configured fallback stands in. */
async function loadFxRate() {
  try {
    return (await getStats()).fxRate
  } catch (error) {
    console.warn('[investasi] fx rate unavailable:', (error as Error).message)
    return config.fallbackFxRate
  }
}

/** Weekly numbers do not need second-level freshness; one shared result keeps polling tabs from re-aggregating Ping and Nokosly. */
const CACHE_MS = 30_000
let cached: { at: number; value: Promise<ProfitSharing> } | null = null

export function getProfitSharing(now = new Date()): Promise<ProfitSharing> {
  if (cached && now.getTime() - cached.at < CACHE_MS) return cached.value
  const value = loadProfitSharing(now)
  const entry = { at: now.getTime(), value }
  cached = entry
  value.catch(() => {
    if (cached === entry) cached = null
  })
  return value
}

/** A friend sees what they put in and what they get back, never what the manager earns on it; that stays on the server. */
export function sharingForViewer(sharing: ProfitSharing, role: Role | null): ProfitSharing {
  if (role === 'owner') return sharing
  return { ...sharing, profit: null, weeks: sharing.weeks.map((week) => ({ ...week, profit: null })) }
}

/** Ping holds the terms (deposits, commissions, transfers); the spend-down over both apps is computed here, the way Ping does. */
async function loadProfitSharing(now: Date): Promise<ProfitSharing> {
  const ping = await fetchPing()
  const allocations = ping.result?.allocations ?? []
  if (ping.enabled && ping.result && !allocations.some((allocation) => allocation.principalIdr !== undefined)) {
    throw new ProfitSharingSetupError('Ping masih memakai model bagi hasil lama. Redeploy Ping versi investasi (modal + komisi).')
  }

  const fxRate = await loadFxRate()
  const investors: SharingInvestor[] = allocations.flatMap((allocation) =>
    allocation.role === 'manager'
      ? []
      : {
          id: allocation.id,
          name: allocation.name,
          depositCents: Math.max(allocation.capitalCents ?? 0, 0),
          depositDate: allocation.depositDate ?? ping.start_date,
          bps: allocation.shareBps,
          paid: Number(allocation.paidIdr),
          heldUsd: Number.isFinite(allocation.heldUsd) ? allocation.heldUsd : 0,
          heldIdr: Number(allocation.heldIdr ?? 0) || 0,
        },
  )
  const orders = ping.enabled && investors.length > 0 ? await loadHeldOrders(ping.start_date) : []
  return computeProfitSharing({
    enabled: ping.enabled,
    startDate: ping.start_date,
    investors,
    orders,
    fxRate,
    notes: NOTES,
    sharedProviders: heldLabels,
    now,
  })
}
