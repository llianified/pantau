import { config } from '@/lib/config'
import { nokoslyDb, pingDb } from '@/lib/db'
import { addDays } from '@/lib/format'
import { sharingNotes } from '@/lib/profit-sharing-notes'
import type { ProfitSharing, SharingPartner, SharingWeek } from '@/lib/profit-sharing-types'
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

type Source = 'ping' | 'nokosly'
type HeldOrder = { at: number; source: Source; costUsd: number; costIdr: number; margin: number }

const BPS = 10_000
const HOUR_MS = 3_600_000

/** Only orders bought through the accounts the deposits went into spend the friends' capital; other providers run on the manager's money. */
const heldProviders = new Set(config.sharingProviders.map(providerKey))
const heldLabels = config.sharingProviders.map(providerLabel)
const NOTES = sharingNotes(heldLabels.join(' + '))

const wibStartMs = (day: string) => Date.parse(`${day}T00:00:00+07:00`)
const wibDay = (ms: number) => new Date(ms + 7 * HOUR_MS).toISOString().slice(0, 10)

/** Monday (YYYY-MM-DD) of the WIB week containing the given WIB day, matching Postgres date_trunc('week'). */
function mondayOf(isoDay: string) {
  const weekday = new Date(`${isoDay}T00:00:00Z`).getUTCDay()
  return addDays(isoDay, -((weekday + 6) % 7))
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

/** Completed deposit-account orders of both apps since `fromDate` 00:00 WIB, oldest first. Ping orders without a cost are skipped. */
async function loadHeldOrders(fromDate: string, fxRate: number): Promise<HeldOrder[]> {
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
  ])) as [
    { at: string | Date; provider: string; cost_usd: number | null; cost_idr: number | null; margin: number | null }[],
    { at: string | Date; provider: string; cost_idr: number; margin: number }[],
  ]
  const held = (provider: string) => heldProviders.has(providerKey(provider))
  return [
    ...pingRows.flatMap((row): HeldOrder[] =>
      held(row.provider) && row.cost_usd !== null && row.cost_idr !== null
        ? [{ at: new Date(row.at).getTime(), source: 'ping', costUsd: row.cost_usd, costIdr: row.cost_idr, margin: row.margin ?? 0 }]
        : [],
    ),
    ...nokoslyRows
      .filter((row) => held(row.provider))
      .map((row): HeldOrder => ({
        at: new Date(row.at).getTime(),
        source: 'nokosly',
        costUsd: row.cost_idr / fxRate,
        costIdr: row.cost_idr,
        margin: row.margin,
      })),
  ].sort((a, b) => a.at - b.at)
}

/** Rate for Nokosly's rupiah costs and for pricing unspent capital; without a fresh reading the configured fallback stands in. */
async function loadFxRate() {
  try {
    return (await getStats()).fxRate
  } catch (error) {
    console.warn('[bagi-hasil] fx rate unavailable:', (error as Error).message)
    return config.fallbackFxRate
  }
}

type Investor = { id: string; name: string; depositUsd: number; depositDate: string; bps: number; paid: number }
type Tranche = { investor: number; at: number; left: number }
type Tally = { used: number; principal: number; commission: number; runningPrincipal: number; runningCommission: number }
type WeekTally = { usedUsd: number; principal: number; commission: number; total: number; capital: number; ping: number; nokosly: number }

/** Below a ten-thousandth of a cent a tranche is treated as spent, so float dust cannot keep a deposit open forever. */
const EPSILON_USD = 1e-6

/**
 * Pays each order's provider cost out of friends' deposits, earliest first, like Ping. Every dollar spent from a deposit is owed
 * back to its friend at that order's rupiah cost with the fixed commission on top; whatever the order earned beyond that is the
 * manager's. Once every deposit is spent, orders run on the manager's money until a newer deposit lands.
 */
function spendCapital(investors: Investor[], orders: HeldOrder[], startDate: string, now: Date) {
  const tranches: Tranche[] = investors
    .flatMap((investor, index) => (investor.depositUsd > 0 ? [{ investor: index, at: wibStartMs(investor.depositDate), left: investor.depositUsd }] : []))
    .sort((a, b) => a.at - b.at || a.investor - b.investor)
  const tallies: Tally[] = investors.map(() => ({ used: 0, principal: 0, commission: 0, runningPrincipal: 0, runningCommission: 0 }))
  const weeks = new Map<string, WeekTally>()
  const currentWeek = mondayOf(wibDay(now.getTime()))
  const open: Tranche[] = []
  let next = 0
  let depositUsd = 0
  let usedUsd = 0
  let exhaustedAt: number | null = null
  const fund = (until: number) => {
    for (; next < tranches.length && tranches[next].at <= until; next += 1) {
      open.push(tranches[next])
      depositUsd += tranches[next].left
      exhaustedAt = null
    }
  }

  const startMs = wibStartMs(startDate)
  for (const order of orders) {
    if (order.at < startMs || order.at > now.getTime()) continue
    fund(order.at)
    const week = mondayOf(wibDay(order.at))
    const tally = weeks.get(week) ?? { usedUsd: 0, principal: 0, commission: 0, total: 0, capital: 0, ping: 0, nokosly: 0 }
    weeks.set(week, tally)
    tally.total += order.margin
    tally[order.source] += order.margin

    const cost = Math.max(order.costUsd, 0)
    const hadCapital = open.length > 0
    let paid = 0
    while (cost - paid > EPSILON_USD && open.length > 0) {
      const tranche = open[0]
      const take = Math.min(tranche.left, cost - paid)
      tranche.left -= take
      paid += take
      const principal = order.costIdr * (take / cost)
      const commission = (principal * investors[tranche.investor].bps) / BPS
      const investor = tallies[tranche.investor]
      investor.used += take
      investor.principal += principal
      investor.commission += commission
      if (week === currentWeek) {
        investor.runningPrincipal += principal
        investor.runningCommission += commission
      }
      tally.usedUsd += take
      tally.principal += principal
      tally.commission += commission
      if (tranche.left <= EPSILON_USD) open.shift()
    }
    tally.capital += cost === 0 ? (hadCapital ? order.margin : 0) : (order.margin * paid) / cost
    usedUsd += paid
    if (paid > 0 && open.length === 0) exhaustedAt = order.at
  }
  fund(now.getTime())

  const remainingUsd = Math.max(depositUsd - usedUsd, 0)
  const exhausted = depositUsd > 0 && remainingUsd <= EPSILON_USD
  return {
    tallies,
    weeks,
    capital: {
      depositUsd,
      usedUsd: Math.min(usedUsd, depositUsd),
      remainingUsd: exhausted ? 0 : remainingUsd,
      exhausted,
      exhaustedAt: exhausted && exhaustedAt !== null ? new Date(exhaustedAt).toISOString() : null,
    },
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

/** A friend sees what they put in and what they get back, never what the manager earns on it; that stays on the server. */
export function sharingForViewer(sharing: ProfitSharing, role: Role | null): ProfitSharing {
  if (role === 'owner') return sharing
  return { ...sharing, profit: null, weeks: sharing.weeks.map((week) => ({ ...week, profit: null })) }
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

async function computeProfitSharing(now: Date): Promise<ProfitSharing> {
  const ping = await fetchPing()
  const allocations = ping.result?.allocations ?? []
  if (ping.enabled && ping.result && !allocations.some((allocation) => allocation.principalIdr !== undefined)) {
    throw new ProfitSharingSetupError('Ping masih memakai model bagi hasil lama. Redeploy Ping versi investasi (modal + komisi).')
  }

  const fxRate = await loadFxRate()
  const investors: Investor[] = allocations.flatMap((allocation) =>
    allocation.role === 'manager'
      ? []
      : {
          id: allocation.id,
          name: allocation.name,
          depositUsd: Math.max(allocation.capitalCents ?? 0, 0) / 100,
          depositDate: allocation.depositDate ?? ping.start_date,
          bps: allocation.shareBps,
          paid: Number(allocation.paidIdr),
        },
  )

  const orders = ping.enabled && investors.length > 0 ? await loadHeldOrders(ping.start_date, fxRate) : []
  const run = spendCapital(investors, orders, ping.start_date, now)
  const currentWeek = mondayOf(wibDay(now.getTime()))

  const weeks: SharingWeek[] = []
  if (ping.enabled) {
    for (let week = mondayOf(ping.start_date); week <= currentWeek; week = addDays(week, 7)) {
      const tally = run.weeks.get(week)
      const principal = Math.round(tally?.principal ?? 0)
      const commission = Math.round(tally?.commission ?? 0)
      weeks.push({
        week,
        current: week === currentWeek,
        usedUsd: tally?.usedUsd ?? 0,
        principal,
        commission,
        owed: principal + commission,
        profit: {
          total: Math.round(tally?.total ?? 0),
          capital: Math.round(tally?.capital ?? 0),
          ping: Math.round(tally?.ping ?? 0),
          nokosly: Math.round(tally?.nokosly ?? 0),
        },
      })
    }
  }

  const partners: SharingPartner[] = investors.map((investor, index) => {
    const tally = run.tallies[index]
    const principal = Math.round(tally.principal)
    const commission = Math.round(tally.commission)
    const owed = principal + commission
    const remainingUsd = Math.max(investor.depositUsd - tally.used, 0)
    const rest = remainingUsd > EPSILON_USD ? remainingUsd * fxRate * (1 + investor.bps / BPS) : 0
    return {
      id: investor.id,
      name: investor.name,
      depositUsd: investor.depositUsd,
      depositDate: investor.depositDate,
      returnPercent: investor.bps / 100,
      usedUsd: Math.min(tally.used, investor.depositUsd),
      remainingUsd: remainingUsd > EPSILON_USD ? remainingUsd : 0,
      principal,
      commission,
      owed,
      paid: investor.paid,
      unpaid: owed - investor.paid,
      thisWeek: Math.round(tally.runningPrincipal + tally.runningCommission),
      fullOwed: owed + Math.round(rest),
    }
  })

  // One friend's overpayment must not hide another's shortfall, so only fall back to the overpaid sum when nobody is owed.
  const stillOwed = sum(partners.map((partner) => Math.max(partner.unpaid, 0)))
  const unpaid = stillOwed > 0 ? stillOwed : sum(partners.map((partner) => Math.min(partner.unpaid, 0)))
  const commissionTotal = sum(partners.map((partner) => partner.commission))
  const weekProfits = weeks.flatMap((week) => (week.profit ? [week.profit] : []))
  const capitalProfit = Math.round(sum([...run.weeks.values()].map((week) => week.capital)))

  return {
    generatedAt: now.toISOString(),
    enabled: ping.enabled,
    startDate: ping.start_date,
    notes: NOTES,
    sharedProviders: heldLabels,
    completedWeeks: weeks.filter((week) => !week.current).length,
    capital: run.capital,
    totals: {
      depositUsd: sum(partners.map((partner) => partner.depositUsd)),
      principal: sum(partners.map((partner) => partner.principal)),
      commission: commissionTotal,
      owed: sum(partners.map((partner) => partner.owed)),
      paid: sum(partners.map((partner) => partner.paid)),
      unpaid,
      thisWeek: sum(partners.map((partner) => partner.thisWeek)),
      fullOwed: sum(partners.map((partner) => partner.fullOwed)),
    },
    profit: {
      total: sum(weekProfits.map((week) => week.total)),
      ping: sum(weekProfits.map((week) => week.ping)),
      nokosly: sum(weekProfits.map((week) => week.nokosly)),
      capital: capitalProfit,
      managerNet: capitalProfit - commissionTotal,
      thisWeek: weeks.find((week) => week.current)?.profit?.total ?? 0,
    },
    fxRate,
    partners,
    weeks,
  }
}
