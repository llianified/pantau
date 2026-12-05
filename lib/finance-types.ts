export const FINANCE_PERIODS = [
  { id: 'hari-ini', label: 'hari ini', days: 1 },
  { id: '7-hari', label: '7 hari', days: 7 },
  { id: '30-hari', label: '30 hari', days: 30 },
  // Since each app's first record; beyond PARTNER_HISTORY_DAYS, so only the owner gets it.
  { id: 'semua', label: 'semua', days: Number.POSITIVE_INFINITY },
] as const

export type FinancePeriodId = (typeof FINANCE_PERIODS)[number]['id']

/** Each app on its own, and both added together. */
export const FINANCE_VIEWS = [
  { id: 'ping', label: 'ping' },
  { id: 'nokosly', label: 'nokosly' },
  { id: 'gabungan', label: 'gabungan' },
] as const

export type FinanceViewId = (typeof FINANCE_VIEWS)[number]['id']

/** Promo is money the app chose to give away to sell more; koreksi is money given back to fix something. */
export type BonusKind = 'promo' | 'koreksi'

export type BonusLine = { id: string; label: string; kind: BonusKind; count: number; amount: number }

export type FinancePeriod = {
  /** Completed orders in the period: what users paid and what the providers cost, in rupiah. */
  sales: { orders: number; revenue: number; cost: number }
  /**
   * Topups created in the period, by how they ended. `replaced` QRIS were swapped for a new one by the user (Ping only).
   * `kept` is what the paid ones left after the gateway fee: the unique code paid on top, minus that fee; `estimated` of
   * them had no recorded fee and were counted at the cashi rate.
   */
  topups: {
    paid: number
    paidAmount: number
    expired: number
    failed: number
    replaced: number
    pending: number
    kept: number
    estimated: number
  }
  /** Balance credited back to users outside orders and topups, split by where it came from. */
  bonus: BonusLine[]
}

/** One WIB day of sales, bonus spend and paid topups, in rupiah. */
export type FinanceDay = {
  day: string
  orders: number
  revenue: number
  cost: number
  promo: number
  correction: number
  topupPaid: number
  topupAmount: number
  topupKept: number
}

/** One view of the keuangan tab: an app, or both together. */
export type FinanceSource = {
  /** Every period for the owner; a partner gets only those within PARTNER_HISTORY_DAYS (financeForViewer). */
  periods: Partial<Record<FinancePeriodId, FinancePeriod>>
  /** The last 30 WIB days for the owner, 7 for a partner, oldest first, today last; days without activity are zero. */
  daily: FinanceDay[]
  /** Mission vouchers still waiting to be used, a promo cost that has not landed yet; null where the app has none. */
  vouchersAvailable: number | null
}

/** Money flows for the hub's keuangan tab. Every figure is a sum or a count; no user rows. */
export type Finance = {
  generatedAt: string
  /** Cashi's fee rate assumed for a topup with no recorded fee, 0–1. */
  cashiFeeRate: number
  views: Record<FinanceViewId, FinanceSource>
}
