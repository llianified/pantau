import { addDays, formatDay } from '@/lib/format'
import type { ProfitSharing, SharingPartner, SharingWeek } from '@/lib/profit-sharing-types'

/*
  The investment arithmetic, kept free of I/O so tests can hold it to Ping's own (lib/admin/profit-sharing.ts in the Ping repo,
  calculateProfitSharing): the same tranche order, the same exact units and the same rounding, over Ping and Nokosly orders
  together. tests/profit-sharing-calc.test.ts runs Ping's cases and expects Ping's numbers.
*/

export type SharingSource = 'ping' | 'nokosly'

/**
 * The pool of a deposit Ping counts against every provider's orders ("gabungan", Ping's PROFIT_SHARING_ALL_PROVIDERS): the
 * money sits in one account, but any order may spend it.
 */
export const ALL_PROVIDERS_POOL = 'all'

/**
 * How a deposit earns, as Ping's returnModel. `fixed`: bps × capital spent, whatever the orders earned. `margin`: bps × the
 * margin of the orders it paid for, netted over the whole deposit and never below Rp 0.
 */
export type ReturnModel = 'fixed' | 'margin'

/** A completed deposit-account order. Decimals stay text, exactly as Postgres returns them. */
export type SharingOrder = {
  at: number
  source: SharingSource
  /**
   * providerKey of the account it was bought through; only deposits in that account pay for it. Absent means the one shared
   * pool Ping had before friends could pick a provider, like an investor without one.
   */
  provider?: string
  /** Provider cost in USD (numeric, 4 decimals); null when the app never learned it. */
  costUsd: string | null
  /** Rupiah per USD the order was priced at, before any buffer. */
  fxRate: string | null
  priceIdr: number
  /** Price given back to the customer after completion; the provider cost stays spent. */
  refundedIdr: number
}

/**
 * `heldUsd` is money held outside the deposit account and `heldIdr` the rupiah Ping values it at (its purchase rate). It never
 * enters the spend-down; `heldIdr` is added to what the friend is owed, without commission. `provider` is the providerKey of
 * the account the deposit sits in (matched against SharingOrder.provider) and `providerLabel` how the page names it.
 */
export type SharingInvestor = {
  id: string; name: string; depositCents: number; depositDate: string; bps: number; paid: number; heldUsd?: number; heldIdr?: number
  provider?: string; providerLabel?: string
  /** When the deposit starts spending (ISO), as Ping reports it; without one it starts at 00:00 WIB of `depositDate`. */
  depositAt?: string
  /** Absent means `fixed`, the only model older Ping deploys know. */
  model?: ReturnModel
  /**
   * Ping's daily renewal: once spent, the same amount opens again at 00:00 WIB of the next day, at most one round a day, until
   * `renewUntil` (the last WIB day a round may open). Each round earns; the principal is reinvested and owed back once, from
   * the last round only.
   */
  renewDaily?: boolean
  renewUntil?: string
  /** Part of `paid` rolled into another deposit rather than sent (Ping's rollover transfers). */
  rolled?: number
  /** Rupiah the friend sent in for this deposit, when Ping records it. */
  funded?: number
}

const depositStartMs = (investor: SharingInvestor) => {
  const at = investor.depositAt === undefined ? NaN : Date.parse(investor.depositAt)
  return Number.isFinite(at) ? at : wibStartMs(investor.depositDate)
}

export type SharingInput = {
  enabled: boolean
  startDate: string
  investors: SharingInvestor[]
  orders: SharingOrder[]
  /** Today's rate, only for estimating what unspent capital will be worth. */
  fxRate: number
  notes: string[]
  sharedProviders: string[]
  now: Date
}

const BPS = 10_000
const HOUR_MS = 3_600_000
const COST_SCALE = 10_000n
const FX_SCALE = 1_000_000n
const MARGIN_SCALE = COST_SCALE * FX_SCALE
const RETURN_SCALE = MARGIN_SCALE * BigInt(BPS)
const CENT_UNITS = COST_SCALE / 100n

export const wibStartMs = (day: string) => Date.parse(`${day}T00:00:00+07:00`)
export const wibDay = (ms: number) => new Date(ms + 7 * HOUR_MS).toISOString().slice(0, 10)

/** Monday (YYYY-MM-DD) of the WIB week containing the given WIB day, matching Postgres date_trunc('week'). */
export function mondayOf(isoDay: string) {
  const weekday = new Date(`${isoDay}T00:00:00Z`).getUTCDay()
  return addDays(isoDay, -((weekday + 6) % 7))
}

/**
 * The WIB day the owner transfers friends' money: every Monday, the start of the Monday–Sunday weeks used here. A Monday is its
 * own transfer day; any other day waits for the next one.
 */
export function nextTransferDay(nowIso: string) {
  const today = wibDay(Date.parse(nowIso))
  const monday = mondayOf(today)
  return monday === today ? today : addDays(monday, 7)
}

/** How the transfer day reads: "hari ini" on the day itself, else "Senin, 7 Des". */
export function transferDayLabel(nowIso: string) {
  const day = nextTransferDay(nowIso)
  return day === wibDay(Date.parse(nowIso)) ? 'hari ini' : formatDay(day, { weekday: 'long', day: 'numeric', month: 'short' })
}

const roundDiv = (value: bigint, scale: bigint) => (value >= 0n ? (value + scale / 2n) / scale : -((-value + scale / 2n) / scale))
const toRupiah = (scaled: bigint) => Number(roundDiv(scaled, MARGIN_SCALE))
const toCommission = (scaled: bigint) => Number(roundDiv(scaled, RETURN_SCALE))
const toUsd = (units: bigint) => Number(units) / Number(COST_SCALE)

/** Non-negative decimal text to an integer in `scale` units; anything else is treated as unknown. */
export function parseFixed(value: string | null, scale: bigint) {
  const match = value?.trim().match(/^(\d+)(?:\.(\d+))?$/)
  if (!match) return null
  const digits = scale.toString().length - 1
  return BigInt(match[1]) * scale + BigInt((match[2] ?? '').slice(0, digits).padEnd(digits, '0') || '0')
}

type Tranche = {
  investor: number; pool: string; at: number; units: bigint; left: bigint; bps: bigint; margin: boolean
  /** Daily deposits open again at 00:00 WIB of the day after this round is spent, up to `renewUntil`. */
  renew: boolean; renewUntil?: string
}
/**
 * `margin` is the deposit's net share of order margins, in MARGIN_SCALE units; it can go below 0 while losses outweigh gains.
 * The `round*` fields cover the latest round of a daily deposit, whose principal is the only part owed back; `emptyDay` is the
 * WIB day that round was spent, null while it is open.
 */
type Tally = {
  used: bigint; principal: bigint; margin: bigint; commission: bigint; runningPrincipal: bigint; runningCommission: bigint
  rounds: number; round: Tranche | null; roundPrincipal: bigint; roundRunningPrincipal: bigint; emptyDay: string | null
}
const byStart = (a: Tranche, b: Tranche) => a.at - b.at || a.investor - b.investor

/**
 * Whether a daily deposit has run its last round: a stop day is set and its latest round was spent (or is still open) on or
 * after it, so no round can open again. Only then is its principal owed back. Ping decides it the same way.
 */
const lastRound = (renewUntil: string | undefined, emptyDay: string | null, today: string) =>
  renewUntil !== undefined && (emptyDay ?? today) >= renewUntil
type WeekTally = { used: bigint; principal: bigint; commission: bigint; total: bigint; capital: bigint; ping: bigint; nokosly: bigint }

const emptyWeek = (): WeekTally => ({ used: 0n, principal: 0n, commission: 0n, total: 0n, capital: 0n, ping: 0n, nokosly: 0n })

/**
 * Pays each order's provider cost out of the friends' deposits in that provider's account, earliest first. Every dollar spent
 * from a deposit is owed back to its friend at that order's rate, with its return on top: the fixed commission on that dollar,
 * or for a margin deposit its share of what that dollar's part of the order earned, netted over the whole deposit and floored
 * at 0. Whatever the order earned beyond that is the manager's. Once a provider's deposits are spent, its orders run on the
 * manager's money there until a newer deposit lands in it.
 */
function spendCapital(input: SharingInput) {
  const { investors, orders, startDate, now } = input
  const tranches: Tranche[] = investors
    .flatMap((investor, index) => {
      const units = BigInt(Math.max(investor.depositCents, 0)) * CENT_UNITS
      return units > 0n
        ? [{
            investor: index, pool: investor.provider ?? '', at: depositStartMs(investor), units, left: units, bps: BigInt(investor.bps),
            margin: investor.model === 'margin', renew: investor.renewDaily === true, renewUntil: investor.renewUntil,
          }]
        : []
    })
    .sort(byStart)
  const tallies: Tally[] = investors.map(() => ({
    used: 0n, principal: 0n, margin: 0n, commission: 0n, runningPrincipal: 0n, runningCommission: 0n,
    rounds: 0, round: null, roundPrincipal: 0n, roundRunningPrincipal: 0n, emptyDay: null,
  }))
  const weeks = new Map<string, WeekTally>()
  const startMs = wibStartMs(startDate)
  const nowMs = now.getTime()
  const currentWeek = mondayOf(wibDay(nowMs))
  // Open deposits per provider account, earliest first; `openCount` spans every account, for when all capital is spent.
  const open = new Map<string, Tranche[]>()
  let openCount = 0
  let depositUnits = 0n
  let usedUnits = 0n
  let exhaustedAt: number | null = null
  let counted = 0
  let uncosted = 0
  let next = 0
  const fund = (until: number) => {
    for (; next < tranches.length && tranches[next].at <= until; next += 1) {
      const tranche = tranches[next]
      const pool = open.get(tranche.pool)
      if (pool) pool.push(tranche)
      else open.set(tranche.pool, [tranche])
      openCount += 1
      depositUnits += tranche.units
      exhaustedAt = null
      const tally = tallies[tranche.investor]
      tally.rounds += 1
      tally.round = tranche
      tally.roundPrincipal = 0n
      tally.roundRunningPrincipal = 0n
      tally.emptyDay = null
    }
  }
  /** Queues a daily deposit's next round among the ones not opened yet, keeping their order. */
  const renew = (spent: Tranche, at: number) => {
    const day = addDays(wibDay(at), 1)
    if (spent.renewUntil !== undefined && day > spent.renewUntil) return
    const round: Tranche = { ...spent, at: wibStartMs(day), left: spent.units }
    let index = next
    while (index < tranches.length && byStart(tranches[index], round) <= 0) index += 1
    tranches.splice(index, 0, round)
  }

  const due = orders.filter((order) => order.at >= startMs && order.at <= nowMs).sort((a, b) => a.at - b.at)
  for (const order of due) {
    fund(order.at)
    const cost = parseFixed(order.costUsd, COST_SCALE)
    const fx = parseFixed(order.fxRate, FX_SCALE)
    if (cost === null || !fx) {
      uncosted += 1
      continue
    }
    const week = mondayOf(wibDay(order.at))
    const tally = weeks.get(week) ?? emptyWeek()
    weeks.set(week, tally)
    const refunded = Math.min(Math.max(order.refundedIdr, 0), order.priceIdr)
    const margin = BigInt(order.priceIdr - refunded) * MARGIN_SCALE - cost * fx
    // The order's own account and the all-provider deposits both pay, earliest deposit first across the two, as Ping does.
    const pools = [open.get(order.provider ?? ''), open.get(ALL_PROVIDERS_POOL)]
      .filter((candidate): candidate is Tranche[] => candidate !== undefined && candidate.length > 0)
    const hadCapital = pools.length > 0
    const earliest = () => pools.filter((candidate) => candidate.length > 0).sort((a, b) => byStart(a[0], b[0]))[0]
    let paid = 0n
    for (let pool = earliest(); paid < cost && pool !== undefined; pool = earliest()) {
      const tranche = pool[0]
      const take = tranche.left < cost - paid ? tranche.left : cost - paid
      tranche.left -= take
      paid += take
      const principal = take * fx
      const investor = tallies[tranche.investor]
      // This deposit's part of the order margin; cost > 0 here, since a free order spends nothing.
      const floorBefore = investor.margin > 0n ? investor.margin : 0n
      investor.margin += (margin * take) / cost
      // A margin deposit earns on its net margin so far, never below 0: a loss first takes back what earlier orders added.
      const commission = tranche.margin ? ((investor.margin > 0n ? investor.margin : 0n) - floorBefore) * tranche.bps : principal * tranche.bps
      investor.used += take
      investor.principal += principal
      investor.roundPrincipal += principal
      investor.commission += commission
      if (week === currentWeek) {
        investor.runningPrincipal += principal
        investor.roundRunningPrincipal += principal
        investor.runningCommission += commission
      }
      tally.used += take
      // A daily deposit's principal is reinvested round after round, so weeks list only its returns.
      if (!tranche.renew) tally.principal += principal
      tally.commission += commission
      if (tranche.left === 0n) {
        pool.shift()
        openCount -= 1
        investor.emptyDay = wibDay(order.at)
        if (tranche.renew) renew(tranche, order.at)
      }
    }
    tally.total += margin
    tally[order.source] += margin
    tally.capital += cost === 0n ? (hadCapital ? margin : 0n) : (margin * paid) / cost
    usedUnits += paid
    if (paid > 0n && openCount === 0) exhaustedAt = order.at
    counted += 1
  }
  fund(nowMs)

  const remaining = depositUnits - usedUnits
  // A daily deposit waiting for tomorrow's round is not used up.
  const exhausted = depositUnits > 0n && remaining <= 0n && next >= tranches.length
  return {
    tallies,
    weeks,
    counted,
    uncosted,
    capital: {
      depositUsd: toUsd(depositUnits),
      usedUsd: toUsd(usedUnits),
      remainingUsd: toUsd(remaining > 0n ? remaining : 0n),
      exhausted,
      exhaustedAt: exhausted && exhaustedAt !== null ? new Date(exhaustedAt).toISOString() : null,
    },
  }
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
const sumBig = (values: bigint[]) => values.reduce((total, value) => total + value, 0n)

/** Running-week money still waiting for a transfer: a friend already paid in full contributes nothing, however much they earned. */
export function unpaidThisWeek(partners: Pick<SharingPartner, 'thisWeek' | 'unpaid'>[]) {
  return sum(partners.map((partner) => Math.max(Math.min(partner.thisWeek, partner.unpaid), 0)))
}

/** What is left to transfer once every remaining deposit is spent, net of what each friend already received. */
export function fullUnpaid(partners: Pick<SharingPartner, 'fullOwed' | 'paid'>[]) {
  return sum(partners.map((partner) => Math.max(partner.fullOwed - partner.paid, 0)))
}

/** Each deposit is a one-time investment; one already spent is finished and drops out of the running capital. */
export function activeDepositUsd(partners: Pick<SharingPartner, 'depositUsd' | 'remainingUsd'>[]) {
  return sum(partners.filter((partner) => partner.remainingUsd > 0).map((partner) => partner.depositUsd))
}

/** Rupiah the unspent capital still adds once spent (capital, plus commission on fixed deposits); finished deposits add nothing. */
export function restOwed(partners: Pick<SharingPartner, 'fullOwed' | 'owed'>[]) {
  return sum(partners.map((partner) => partner.fullOwed - partner.owed))
}

export function computeProfitSharing(input: SharingInput): ProfitSharing {
  const { now, investors, enabled, startDate, fxRate } = input
  const run = spendCapital(input)
  const currentWeek = mondayOf(wibDay(now.getTime()))

  const weeks: SharingWeek[] = []
  if (enabled) {
    for (let week = mondayOf(startDate); week <= currentWeek; week = addDays(week, 7)) {
      const tally = run.weeks.get(week) ?? emptyWeek()
      const principal = toRupiah(tally.principal)
      const commission = toCommission(tally.commission)
      weeks.push({
        week,
        current: week === currentWeek,
        usedUsd: toUsd(tally.used),
        principal,
        commission,
        owed: principal + commission,
        profit: { total: toRupiah(tally.total), capital: toRupiah(tally.capital), ping: toRupiah(tally.ping), nokosly: toRupiah(tally.nokosly) },
      })
    }
  }

  const today = wibDay(now.getTime())
  const partners: SharingPartner[] = investors.map((investor, index) => {
    const tally = run.tallies[index]
    const daily = investor.renewDaily === true
    // A daily deposit reinvests each round's principal; only its last round's comes back.
    const owesPrincipal = !daily || lastRound(investor.renewUntil, tally.emptyDay, today)
    const principal = owesPrincipal ? toRupiah(daily ? tally.roundPrincipal : tally.principal) : 0
    const runningPrincipal = owesPrincipal ? (daily ? tally.roundRunningPrincipal : tally.runningPrincipal) : 0n
    const commission = toCommission(tally.commission)
    // Held money is the friend's own money waiting outside the deposit account: owed back as bought, never earning commission.
    const held = Math.max(investor.heldIdr ?? 0, 0)
    const owed = principal + commission + held
    const depositUsd = investor.depositDate <= today ? Math.max(investor.depositCents, 0) / 100 : 0
    const depositUnits = BigInt(Math.round(depositUsd * 100)) * CENT_UNITS
    const remainingUsd = daily
      ? toUsd(depositUnits > 0n ? (tally.round?.left ?? 0n) : 0n)
      : toUsd(depositUnits > tally.used ? depositUnits - tally.used : 0n)
    const returnModel: ReturnModel = investor.model === 'margin' ? 'margin' : 'fixed'
    // A margin deposit's share of orders not yet made is unknown, so only its capital is projected. A daily deposit that keeps
    // renewing projects nothing: its principal stays in, and its returns depend on rounds not opened yet.
    const rest = !owesPrincipal ? 0 : remainingUsd * fxRate * (returnModel === 'margin' ? 1 : 1 + investor.bps / BPS)
    return {
      id: investor.id,
      name: investor.name,
      provider: investor.providerLabel ?? null,
      depositUsd,
      depositDate: investor.depositDate,
      returnModel,
      returnPercent: investor.bps / 100,
      capitalProfit: toRupiah(tally.margin),
      renewDaily: daily,
      renewing: daily && !owesPrincipal,
      renewUntil: daily ? investor.renewUntil ?? null : null,
      rounds: tally.rounds,
      usedUsd: toUsd(tally.used),
      remainingUsd,
      heldUsd: Math.max(investor.heldUsd ?? 0, 0),
      held,
      principal,
      commission,
      owed,
      paid: investor.paid,
      rolled: Math.min(Math.max(investor.rolled ?? 0, 0), Math.max(investor.paid, 0)),
      funded: investor.funded && investor.funded > 0 ? investor.funded : null,
      // The friend's capital still with the manager, at today's rate: a renewing deposit's whole amount, or what a deposit
      // has not spent yet (owed back once it is).
      capitalIn: Math.round((daily && !owesPrincipal ? depositUsd : owesPrincipal ? remainingUsd : 0) * fxRate),
      unpaid: owed - investor.paid,
      thisWeek: toRupiah(runningPrincipal) + toCommission(tally.runningCommission),
      fullOwed: owed + Math.round(rest),
    }
  })

  // One friend's overpayment must not hide another's shortfall, so only fall back to the overpaid sum when nobody is owed.
  const stillOwed = sum(partners.map((partner) => Math.max(partner.unpaid, 0)))
  const unpaid = stillOwed > 0 ? stillOwed : sum(partners.map((partner) => Math.min(partner.unpaid, 0)))
  const commissionTotal = sum(partners.map((partner) => partner.commission))
  const allWeeks = [...run.weeks.values()]
  const capitalProfit = toRupiah(sumBig(allWeeks.map((week) => week.capital)))
  const thisWeek = run.weeks.get(currentWeek)

  return {
    generatedAt: now.toISOString(),
    enabled,
    startDate,
    notes: input.notes,
    sharedProviders: input.sharedProviders,
    completedWeeks: weeks.filter((week) => !week.current).length,
    capital: run.capital,
    orders: { counted: run.counted, uncosted: run.uncosted },
    totals: {
      depositUsd: sum(partners.map((partner) => partner.depositUsd)),
      principal: sum(partners.map((partner) => partner.principal)),
      commission: commissionTotal,
      held: sum(partners.map((partner) => partner.held)),
      owed: sum(partners.map((partner) => partner.owed)),
      paid: sum(partners.map((partner) => partner.paid)),
      rolled: sum(partners.map((partner) => partner.rolled)),
      funded: sum(partners.map((partner) => partner.funded ?? 0)),
      capitalRenewing: sum(partners.filter((partner) => partner.renewing).map((partner) => partner.capitalIn)),
      capitalUnspent: sum(partners.filter((partner) => !partner.renewing).map((partner) => partner.capitalIn)),
      commissionThisWeek: thisWeek ? toCommission(thisWeek.commission) : 0,
      unpaid,
      thisWeek: sum(partners.map((partner) => partner.thisWeek)),
      unpaidThisWeek: unpaidThisWeek(partners),
      fullOwed: sum(partners.map((partner) => partner.fullOwed)),
      activeDepositUsd: activeDepositUsd(partners),
      restOwed: restOwed(partners),
      fullUnpaid: fullUnpaid(partners),
    },
    profit: {
      total: toRupiah(sumBig(allWeeks.map((week) => week.total))),
      ping: toRupiah(sumBig(allWeeks.map((week) => week.ping))),
      nokosly: toRupiah(sumBig(allWeeks.map((week) => week.nokosly))),
      capital: capitalProfit,
      managerNet: capitalProfit - commissionTotal,
      thisWeek: thisWeek ? toRupiah(thisWeek.total) : 0,
    },
    fxRate,
    partners,
    weeks,
  }
}
