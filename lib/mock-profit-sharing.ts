import { config } from '@/lib/config'
import { addDays } from '@/lib/format'
import { activeDepositUsd, fullUnpaid, restOwed, unpaidThisWeek } from '@/lib/profit-sharing-calc'
import { sharingNotes } from '@/lib/profit-sharing-notes'
import type { ProfitSharing, SharingPartner, SharingWeek } from '@/lib/profit-sharing-types'
import { computeSharingCosts, costSettingsFromConfig } from '@/lib/sharing-costs'

const ORDER_FX = 16_420
const MOCK_FEE_PERCENT = 2

/** Oldest first; the last entry is the running week. `usedUsd` is the deposit-account provider cost that week. */
const WEEKS = [
  { usedUsd: 1.6, ping: 412_300, nokosly: 251_800 },
  { usedUsd: 1.4, ping: 588_900, nokosly: 318_400 },
  { usedUsd: 1.2, ping: -96_400, nokosly: 142_100 },
  { usedUsd: 1.3, ping: 731_250, nokosly: 402_600 },
  { usedUsd: 0.9, ping: 655_800, nokosly: 453_832 },
  { usedUsd: 0.55, ping: 284_600, nokosly: 23_339 },
]
/**
 * Partner A's first $5 is spent and paid out by rolling it into a second deposit; Partner B's one deposit is still running. Partner
 * C's newer deposit earns 30% of its orders' margin instead of a fixed commission and renews daily, so its principal stays in. Capital is spent in this order.
 */
const FRIENDS = [
  { id: 'partner-1', name: 'Partner A', depositUsd: 5, weekOffset: 0, returnPercent: 35, model: 'fixed', daily: false, paid: 120_612, rolled: 120_612, funded: 104_000, heldUsd: 0.5271, held: 9_777 },
  { id: 'partner-4', name: 'Partner C', depositUsd: 8, weekOffset: 3, returnPercent: 30, model: 'margin', daily: true, paid: 0, rolled: 0, funded: 147_000, heldUsd: 0, held: 0 },
  { id: 'partner-3', name: 'Partner A', depositUsd: 7.29, weekOffset: 4, returnPercent: 35, model: 'fixed', daily: false, paid: 0, rolled: 0, funded: null, heldUsd: 0, held: 0 },
  { id: 'partner-2', name: 'Partner B', depositUsd: 10, weekOffset: 2, returnPercent: 35, model: 'fixed', daily: false, paid: 0, rolled: 0, funded: 184_000, heldUsd: 0, held: 0 },
] as const
/** Share of each week's margin earned on the friends' capital, for the owner-only profit lines. */
const CAPITAL_MARGIN_PER_USD = 9_800
/** What a deposit earns on each dollar spent: its commission on the dollar, or its share of that dollar's margin. */
const returnPerUsd = (friend: (typeof FRIENDS)[number]) =>
  (friend.model === 'margin' ? CAPITAL_MARGIN_PER_USD : ORDER_FX) * (friend.returnPercent / 100)

function mondayOf(now: Date) {
  const local = new Date(now.getTime() + 7 * 3_600_000)
  const day = local.toISOString().slice(0, 10)
  return addDays(day, -((local.getUTCDay() + 6) % 7))
}

export function createMockProfitSharing(now = new Date()): ProfitSharing {
  const currentWeek = mondayOf(now)
  const firstWeek = addDays(currentWeek, -7 * (WEEKS.length - 1))
  const fxRate = config.fallbackFxRate
  const left = FRIENDS.map((friend) => friend.depositUsd)
  const used = FRIENDS.map(() => 0)
  const running = FRIENDS.map(() => 0)

  const weeks: SharingWeek[] = WEEKS.map((source, index) => {
    let cost = source.usedUsd
    let usedUsd = 0
    let commission = 0
    FRIENDS.forEach((friend, friendIndex) => {
      if (friend.weekOffset > index || cost <= 0) return
      const take = Math.min(left[friendIndex], cost)
      left[friendIndex] -= take
      used[friendIndex] += take
      cost -= take
      usedUsd += take
      commission += take * returnPerUsd(friend)
      if (index === WEEKS.length - 1) running[friendIndex] += take
    })
    const principal = Math.round(usedUsd * ORDER_FX)
    const total = source.ping + source.nokosly
    return {
      week: addDays(firstWeek, index * 7),
      current: index === WEEKS.length - 1,
      usedUsd,
      principal,
      commission: Math.round(commission),
      owed: principal + Math.round(commission),
      profit: { total, capital: Math.round(usedUsd * CAPITAL_MARGIN_PER_USD), ping: source.ping, nokosly: source.nokosly },
    }
  })

  const partners: SharingPartner[] = FRIENDS.map((friend, index) => {
    // A daily deposit reinvests its principal; the mock keeps it in its first round.
    const principal = friend.daily ? 0 : Math.round(used[index] * ORDER_FX)
    const commission = Math.round(used[index] * returnPerUsd(friend))
    // Margin deposits project only their capital; their share of later orders is unknown.
    const restRate = friend.model === 'margin' ? 0 : friend.returnPercent / 100
    const rest = friend.daily ? 0 : Math.round(left[index] * fxRate * (1 + restRate))
    const owed = principal + commission + friend.held
    return {
      id: friend.id,
      name: friend.name,
      provider: 'VAK-SMS',
      depositUsd: friend.depositUsd,
      depositDate: addDays(firstWeek, friend.weekOffset * 7),
      returnModel: friend.model,
      renewDaily: friend.daily,
      renewing: friend.daily,
      renewUntil: null,
      rounds: 1,
      returnPercent: friend.returnPercent,
      capitalProfit: Math.round(used[index] * CAPITAL_MARGIN_PER_USD),
      usedUsd: used[index],
      remainingUsd: left[index],
      heldUsd: friend.heldUsd,
      held: friend.held,
      principal,
      commission,
      owed,
      paid: friend.paid,
      rolled: friend.rolled,
      funded: friend.funded,
      capitalIn: Math.round((friend.daily ? friend.depositUsd : left[index]) * fxRate),
      unpaid: owed - friend.paid,
      thisWeek: Math.round((friend.daily ? 0 : running[index] * ORDER_FX) + running[index] * returnPerUsd(friend)),
      fullOwed: owed + rest,
    }
  })

  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
  const depositUsd = sum(FRIENDS.map((friend) => friend.depositUsd))
  const usedUsd = sum(used)
  const commission = sum(partners.map((partner) => partner.commission))
  const capitalProfit = sum(weeks.map((week) => week.profit?.capital ?? 0))

  const sharing: ProfitSharing = {
    generatedAt: now.toISOString(),
    enabled: true,
    startDate: firstWeek,
    notes: sharingNotes('VAK-SMS'),
    sharedProviders: ['VAK-SMS'],
    completedWeeks: WEEKS.length - 1,
    capital: { depositUsd, usedUsd, remainingUsd: depositUsd - usedUsd, exhausted: false, exhaustedAt: null },
    orders: { counted: 412, uncosted: 2 },
    totals: {
      depositUsd,
      principal: sum(partners.map((partner) => partner.principal)),
      commission,
      held: sum(partners.map((partner) => partner.held)),
      owed: sum(partners.map((partner) => partner.owed)),
      paid: sum(partners.map((partner) => partner.paid)),
      unpaid: sum(partners.map((partner) => Math.max(partner.unpaid, 0))),
      thisWeek: sum(partners.map((partner) => partner.thisWeek)),
      unpaidThisWeek: unpaidThisWeek(partners),
      fullOwed: sum(partners.map((partner) => partner.fullOwed)),
      activeDepositUsd: activeDepositUsd(partners),
      restOwed: restOwed(partners),
      fullUnpaid: fullUnpaid(partners),
      rolled: sum(partners.map((partner) => partner.rolled)),
      funded: sum(partners.map((partner) => partner.funded ?? 0)),
      capitalRenewing: sum(partners.filter((partner) => partner.renewing).map((partner) => partner.capitalIn)),
      capitalUnspent: sum(partners.filter((partner) => !partner.renewing).map((partner) => partner.capitalIn)),
      commissionThisWeek: weeks.at(-1)?.commission ?? 0,
    },
    profit: {
      total: sum(WEEKS.map((week) => week.ping + week.nokosly)),
      ping: sum(WEEKS.map((week) => week.ping)),
      nokosly: sum(WEEKS.map((week) => week.nokosly)),
      capital: capitalProfit,
      managerNet: capitalProfit - commission,
      thisWeek: weeks.at(-1)?.profit?.total ?? 0,
    },
    fxRate,
    partners,
    weeks,
  }
  // The preview shows a potongan even before the owner sets one, so the transfer lines can be reviewed.
  const settings = { ...costSettingsFromConfig(), feePercent: config.sharingFeePercent || MOCK_FEE_PERCENT }
  return { ...sharing, costs: computeSharingCosts(sharing, ['vak'], settings, now) }
}
