import { config } from '@/lib/config'
import { addDays } from '@/lib/format'
import { ALL_PROVIDERS_POOL, wibDay, wibStartMs } from '@/lib/profit-sharing-calc'
import type { ProfitSharing, SharingCosts, SharingIdealFee, SharingTransferCut } from '@/lib/profit-sharing-types'
import { providerKey } from '@/lib/stats'

const DAY_MS = 86_400_000
/** The ideal potongan looks at this many recent weeks, the running one included. */
export const IDEAL_WINDOW_WEEKS = 4

export type SharingCostSettings = {
  feePercent: number
  withdrawFee: number
  /** Top-up fee in percent, by providerKey. */
  topupFees: Record<string, number>
  opsMonthlyUsd: number
}

/** "vak-sms:1.6,smsbower:1" → { vak: 1.6, smsbower: 1 }; malformed pairs are skipped. */
export function parseTopupFees(value: string): Record<string, number> {
  const fees: Record<string, number> = {}
  for (const pair of value.split(',')) {
    const [id, percent] = pair.split(':').map((part) => part.trim())
    const parsed = Number(percent)
    if (id && percent && Number.isFinite(parsed) && parsed >= 0) fees[providerKey(id)] = parsed
  }
  return fees
}

export function costSettingsFromConfig(): SharingCostSettings {
  return {
    feePercent: config.sharingFeePercent,
    withdrawFee: config.sharingWithdrawFee,
    topupFees: parseTopupFees(config.topupFees),
    opsMonthlyUsd: config.opsMonthlyUsd,
  }
}

/** The potongan first, then the withdrawal fee per partner; what is received never goes below Rp 0. */
export function cutTransfer(transfer: number, transfers: number, settings: Pick<SharingCostSettings, 'feePercent' | 'withdrawFee'>): SharingTransferCut {
  if (transfer <= 0 || transfers <= 0) return { transfer: Math.max(transfer, 0), transfers: 0, fee: 0, withdrawFee: 0, received: Math.max(transfer, 0) }
  const fee = Math.round((transfer * settings.feePercent) / 100)
  const withdrawFee = Math.min(settings.withdrawFee * transfers, transfer - fee)
  return { transfer, transfers, fee, withdrawFee, received: transfer - fee - withdrawFee }
}

function addCuts(cuts: SharingTransferCut[]): SharingTransferCut {
  const total = { transfer: 0, transfers: 0, fee: 0, withdrawFee: 0, received: 0 }
  for (const cut of cuts) for (const key of Object.keys(total) as (keyof SharingTransferCut)[]) total[key] += cut[key]
  return total
}

/** Average top-up fee of the deposit accounts; an all-provider deposit tops up everywhere, so it averages every known fee. */
function topupPercent(accounts: readonly string[], fees: Record<string, number>) {
  const everywhere = accounts.length === 0 || accounts.includes(ALL_PROVIDERS_POOL)
  const rates = everywhere ? Object.values(fees) : accounts.flatMap((key) => (key in fees ? fees[key] : []))
  return rates.length > 0 ? rates.reduce((sum, rate) => sum + rate, 0) / rates.length : 0
}

function idealFee(sharing: ProfitSharing, accounts: readonly string[], settings: SharingCostSettings, now: Date): SharingIdealFee | null {
  const recent = sharing.weeks.slice(-IDEAL_WINDOW_WEEKS)
  if (recent.length === 0 || recent.some((week) => week.profit === null)) return null
  const startMs = wibStartMs(sharing.startDate)
  let days = 0
  for (const week of recent) {
    const from = Math.max(wibStartMs(week.week), startMs)
    const until = Math.min(wibStartMs(addDays(week.week, 7)), now.getTime())
    days += Math.max(until - from, 0) / DAY_MS
  }
  const transfer = recent.reduce((sum, week) => sum + week.owed, 0)
  const usedUsd = recent.reduce((sum, week) => sum + week.usedUsd, 0)
  const capital = recent.reduce((sum, week) => sum + (week.profit?.capital ?? 0), 0)
  const total = recent.reduce((sum, week) => sum + (week.profit?.total ?? 0), 0)
  // With no business profit to split, the friends' capital carries the running costs alone.
  const capitalShare = total > 0 ? Math.min(Math.max(capital / total, 0), 1) : 1
  const rate = topupPercent(accounts, settings.topupFees)
  const topupCost = Math.round((usedUsd * sharing.fxRate * rate) / 100)
  const opsCost = Math.round(((settings.opsMonthlyUsd * sharing.fxRate * days) / 30) * capitalShare)
  const percent = transfer > 0 ? ((topupCost + opsCost) / transfer) * 100 : null
  return {
    from: wibDay(Math.max(wibStartMs(recent[0].week), startMs)),
    days,
    transfer,
    usedUsd,
    topupPercent: rate,
    topupCost,
    opsMonthlyUsd: settings.opsMonthlyUsd,
    capitalShare,
    opsCost,
    percent,
    suggestedPercent: percent === null ? null : Math.ceil(percent * 2) / 2,
  }
}

/**
 * The cut on each weekly transfer, applied only to its total at the end so Ping's spend-down stays untouched, and the
 * potongan that would cover the capital's running costs. `accounts` are the deposit accounts as providerKeys.
 */
export function computeSharingCosts(sharing: ProfitSharing, accounts: readonly string[], settings: SharingCostSettings, now = new Date()): SharingCosts {
  const unpaidByName = new Map<string, number>()
  for (const partner of sharing.partners) {
    unpaidByName.set(partner.name, (unpaidByName.get(partner.name) ?? 0) + Math.max(partner.unpaid, 0))
  }
  const next = addCuts([...unpaidByName.values()].map((unpaid) => cutTransfer(unpaid, unpaid > 0 ? 1 : 0, settings)))

  const weeks: SharingCosts['weeks'] = {}
  for (const week of sharing.weeks) {
    const sunday = addDays(week.week, 6)
    const names = new Set(sharing.partners.filter((partner) => partner.depositDate <= sunday).map((partner) => partner.name))
    weeks[week.week] = cutTransfer(week.owed, names.size, settings)
  }

  return {
    feePercent: settings.feePercent,
    withdrawFee: settings.withdrawFee,
    next,
    weeks,
    ideal: idealFee(sharing, accounts, settings, now),
  }
}
