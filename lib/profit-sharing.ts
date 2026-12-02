import { config } from '@/lib/config'
import { nokoslyDb, pingDb } from '@/lib/db'
import { sharingNotes } from '@/lib/profit-sharing-notes'
import { ALL_PROVIDERS_POOL, computeProfitSharing, wibStartMs, type SharingInvestor, type SharingOrder } from '@/lib/profit-sharing-calc'
import type { ProfitSharing } from '@/lib/profit-sharing-types'
import { loadNokoslyOrderCosts, loadPingOrderCosts } from '@/lib/queries.mjs'
import type { Role } from '@/lib/session'
import { computeSharingCosts, costSettingsFromConfig } from '@/lib/sharing-costs'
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
  /** Instant (ISO) the deposit starts spending: when it was saved on its own date, else 00:00 WIB. Absent on older Ping deploys. */
  depositAt?: string | null
  /** Provider account holding the deposit, only its orders spend it; null for the manager, absent on older Ping deploys. */
  depositProvider?: string | null
  /** Return rate in basis points: of the capital spent, or of its margin on the margin model. */
  shareBps: number
  /** How the deposit earns; older Ping deploys leave it out, which means the fixed commission. */
  returnModel?: 'fixed' | 'margin'
  /** The deposit opens again each day once spent; older Ping deploys leave it out, which means one round. */
  renewDaily?: boolean
  /** Last WIB day a daily deposit may open a round; null or absent keeps renewing. */
  renewUntil?: string | null
  /** Part of paidIdr rolled into another deposit rather than sent; absent on older Ping deploys. */
  rolledIdr?: string
  /** Rupiah the friend sent in for this deposit; null or absent when not recorded. */
  fundedIdr?: string | null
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
  /** The account a deposit without a provider sits in. */
  provider?: string
  /** Every account holding a deposit; older Ping deploys leave it out. */
  providers?: string[]
  notes: string[]
  result: { allocations: Allocation[] } | null
}

/**
 * Only orders bought through the accounts the deposits went into spend the friends' capital; other providers run on the
 * manager's money. Ping names each friend's account; older deploys name none, so SHARING_PROVIDERS stands in as one shared pool.
 */
export function depositAccounts(ping: Pick<PingAnswer, 'provider' | 'providers'>) {
  const perFriend = Array.isArray(ping.providers) && ping.providers.length > 0
  const ids = perFriend ? (ping.providers as string[]) : config.sharingProviders
  const fallback = ping.provider ?? ids[0] ?? ''
  return {
    perFriend,
    ids,
    labels: ids.map(accountLabel),
    /** The pool and label of one friend's deposit; without per-friend accounts everyone shares the unnamed pool. */
    of(depositProvider: string | null | undefined) {
      if (!perFriend) return { provider: undefined, providerLabel: ids.length === 1 ? providerLabel(ids[0]) : undefined }
      const id = depositProvider ?? fallback
      return { provider: providerKey(id), providerLabel: accountLabel(id) }
    },
  }
}

type DepositAccounts = ReturnType<typeof depositAccounts>

/** How an account is named on the page; Ping's all-provider deposits ("all") read as every provider. */
function accountLabel(id: string) {
  return providerKey(id) === ALL_PROVIDERS_POOL ? 'Semua provider' : providerLabel(id)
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

function dbError(app: string, error: Error & { code?: string }) {
  if (error.code === '42501') return new ProfitSharingSetupError(`Role ${app}_DATABASE_URL belum boleh membaca tabel orders: ${error.message}`)
  return new Error(`Gagal baca DB ${app === 'PING' ? 'Ping' : 'Nokosly'}: ${error.message}`)
}

type PingCostRow = { at: string | Date; provider: string; cost_usd: string | null; fx_rate: string | null; price_idr: number; refunded_idr: number }
type NokoslyCostRow = { at: string | Date; provider: string; cost_usd: string | null; fx_rate: string | null; price_idr: number; refunded: boolean }

/** Completed deposit-account orders of both apps since `fromDate` 00:00 WIB. Ones without a cost are kept, to be counted as uncosted. */
async function loadHeldOrders(fromDate: string, accounts: DepositAccounts, investors: readonly SharingInvestor[]): Promise<SharingOrder[]> {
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
  const heldKeys = new Set([...accounts.ids.map(providerKey), ...investors.flatMap((investor) => investor.provider ?? [])])
  // An all-provider deposit is spent by every order, so then no order is left out.
  const held = (provider: string) => heldKeys.has(ALL_PROVIDERS_POOL) || heldKeys.has(providerKey(provider))
  const pool = (provider: string) => (accounts.perFriend ? providerKey(provider) : undefined)
  return [
    ...pingRows.filter((row) => held(row.provider)).map((row): SharingOrder => ({
      at: new Date(row.at).getTime(),
      source: 'ping',
      provider: pool(row.provider),
      costUsd: row.cost_usd,
      fxRate: row.fx_rate,
      priceIdr: Number(row.price_idr),
      refundedIdr: Number(row.refunded_idr),
    })),
    ...nokoslyRows.filter((row) => held(row.provider)).map((row): SharingOrder => ({
      at: new Date(row.at).getTime(),
      source: 'nokosly',
      provider: pool(row.provider),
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

/**
 * Requests arriving together share one computation, but a finished result is never reused. A 30-second snapshot lived in each
 * server instance's memory, and the page render and /api/investasi could be answered by instances whose snapshots had different
 * ages, so on reload or the next poll the numbers stepped back and then forward again.
 */
let inflight: Promise<ProfitSharing> | null = null

export function getProfitSharing(now = new Date()): Promise<ProfitSharing> {
  if (inflight) return inflight
  const value = loadProfitSharing(now).finally(() => {
    if (inflight === value) inflight = null
  })
  inflight = value
  return value
}

/**
 * The owner chose full transparency on this page: a signed-in friend sees every investment figure the owner sees, the
 * manager's earnings and the business profit included, so they can check every rupiah. Only a request without a session
 * (which the routes refuse before this) would get the figures stripped. Other pages keep masking theirs.
 */
export function sharingForViewer(sharing: ProfitSharing, role: Role | null): ProfitSharing {
  if (role === 'owner' || role === 'partner') return sharing
  return {
    ...sharing,
    profit: null,
    weeks: sharing.weeks.map((week) => ({ ...week, profit: null })),
    // The ideal potongan is built from the business profit, so it goes with it.
    ...(sharing.costs ? { costs: { ...sharing.costs, ideal: null } } : {}),
    partners: sharing.partners.map((partner) => (partner.returnModel === 'margin' ? partner : { ...partner, capitalProfit: null })),
  }
}

/** Ping holds the terms (deposits, commissions, transfers); the spend-down over both apps is computed here, the way Ping does. */
async function loadProfitSharing(now: Date): Promise<ProfitSharing> {
  const ping = await fetchPing()
  const allocations = ping.result?.allocations ?? []
  if (ping.enabled && ping.result && !allocations.some((allocation) => allocation.principalIdr !== undefined)) {
    throw new ProfitSharingSetupError('Ping masih memakai model bagi hasil lama. Redeploy Ping versi investasi (modal + komisi).')
  }

  const fxRate = await loadFxRate()
  const accounts = depositAccounts(ping)
  const investors: SharingInvestor[] = allocations.flatMap((allocation) =>
    allocation.role === 'manager'
      ? []
      : {
          id: allocation.id,
          name: allocation.name,
          ...accounts.of(allocation.depositProvider),
          depositCents: Math.max(allocation.capitalCents ?? 0, 0),
          depositDate: allocation.depositDate ?? ping.start_date,
          ...(allocation.depositAt ? { depositAt: allocation.depositAt } : {}),
          bps: allocation.shareBps,
          model: allocation.returnModel === 'margin' ? 'margin' : 'fixed',
          renewDaily: allocation.renewDaily === true,
          ...(allocation.renewDaily === true && allocation.renewUntil ? { renewUntil: allocation.renewUntil } : {}),
          paid: Number(allocation.paidIdr),
          rolled: Number(allocation.rolledIdr ?? 0) || 0,
          ...(allocation.fundedIdr ? { funded: Number(allocation.fundedIdr) || 0 } : {}),
          heldUsd: Number.isFinite(allocation.heldUsd) ? allocation.heldUsd : 0,
          heldIdr: Number(allocation.heldIdr ?? 0) || 0,
        },
  )
  const orders = ping.enabled && investors.length > 0 ? await loadHeldOrders(ping.start_date, accounts, investors) : []
  const sharing = computeProfitSharing({
    enabled: ping.enabled,
    startDate: ping.start_date,
    investors,
    orders,
    fxRate,
    notes: sharingNotes(accounts.labels.join(' + ')),
    sharedProviders: accounts.labels,
    now,
  })
  return { ...sharing, costs: computeSharingCosts(sharing, accounts.ids.map(providerKey), costSettingsFromConfig(), now) }
}
