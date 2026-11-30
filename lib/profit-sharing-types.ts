/** A friend who receives a transfer. The manager is never listed: their part stays in the business cash, which the gaji page already accounts for. */
export type SharingPartner = {
  id: string
  name: string
  /** Deposit the share is based on, in USD. Fixed once recorded; it does not follow the provider balance. Null when Ping predates deposit-based shares. */
  capitalUsd: number | null
  sharePercent: number
  share: number
  paid: number
  unpaid: number
  thisWeek: number
}

/** `profit` is ping + nokosly for the week, counting only orders through the deposit accounts; `cumulative` runs through this week. */
export type SharingWeek = { week: string; current: boolean; ping: number; nokosly: number; profit: number; cumulative: number }

export type ProfitSharing = {
  generatedAt: string
  enabled: boolean
  startDate: string
  notes: string[]
  /** Provider accounts holding the deposits (SHARING_PROVIDERS), as labels; only their orders' profit is shared. */
  sharedProviders: string[]
  completedWeeks: number
  /** Ping + Nokosly profit through the deposit accounts since the start date that the friends' shares are taken from. */
  profit: {
    total: number
    /** Part of `total` earned while the deposits were still being spent; the friends' shares are taken from this. */
    shared: number
    ping: number
    nokosly: number
    thisWeek: number
  }
  /**
   * Combined deposits (manager + friends) spent down by the deposit accounts' order costs since the start.
   * Once exhausted, later profit stays with the manager until a new deposit. Null when Ping has no deposit amounts.
   * `profitPerUsd` is the shared margin per dollar of deposit spent so far (null before the first costed order),
   * used to estimate what the friends still earn before the deposits run out.
   */
  capital: { depositUsd: number; usedUsd: number; exhausted: boolean; profitPerUsd: number | null } | null
  /** Sums over friends only. */
  totals: {
    sharePercent: number
    share: number
    paid: number
    unpaid: number
    thisWeek: number
  }
  /**
   * Working balance: the provider accounts the deposits went into (SHARING_PROVIDERS) now, against every allocation's deposit combined.
   * It shows whether orders can keep running, not what anyone owns.
   * Null when a deposit amount predates Ping's capital field or the balance has no fresh reading.
   */
  pool: { startUsd: number; nowUsd: number; checkedAt: string; providers: string[] } | null
  /** Rupiah per USD from the dashboards (Nokosly's rate, else the configured fallback); only used to estimate a deposit in rupiah. */
  fxRate: number
  partners: SharingPartner[]
  weeks: SharingWeek[]
}
