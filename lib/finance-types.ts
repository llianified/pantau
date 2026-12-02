export const FINANCE_PERIODS = [
  { id: 'hari-ini', label: 'hari ini', days: 1 },
  { id: '7-hari', label: '7 hari', days: 7 },
  { id: '30-hari', label: '30 hari', days: 30 },
] as const

export type FinancePeriodId = (typeof FINANCE_PERIODS)[number]['id']

/** Promo is money Ping chose to give away to sell more; koreksi is money given back to fix something. */
export type BonusKind = 'promo' | 'koreksi'

export type BonusLine = { id: string; label: string; kind: BonusKind; count: number; amount: number }

export type FinancePeriod = {
  /** Completed orders in the period: what users paid and what the providers cost, in rupiah. */
  sales: { orders: number; revenue: number; cost: number }
  /** Topups created in the period, by how they ended. `replaced` QRIS were swapped for a new one by the user. */
  topups: { paid: number; paidAmount: number; expired: number; failed: number; replaced: number; pending: number }
  /** Balance credited back to users (ledger ADJUSTMENT + REFUND), split by where it came from. */
  bonus: BonusLine[]
}

/** One WIB day of Ping's sales, bonus spend and paid topups, in rupiah. */
export type FinanceDay = {
  day: string
  orders: number
  revenue: number
  cost: number
  promo: number
  correction: number
  topupPaid: number
  topupAmount: number
}

/** Ping's money flows for the hub's keuangan tab. Every figure is a sum or a count; no user rows. */
export type Finance = {
  generatedAt: string
  /** Every period for the owner; a partner gets only those within PARTNER_HISTORY_DAYS (financeForViewer). */
  periods: Partial<Record<FinancePeriodId, FinancePeriod>>
  /** The last 30 WIB days for the owner, 7 for a partner, oldest first, today last; days without activity are zero. */
  daily: FinanceDay[]
  /** Mission vouchers still waiting to be used, a promo cost that has not landed yet. */
  vouchersAvailable: number
}
