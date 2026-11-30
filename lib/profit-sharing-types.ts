export type SharingPartner = {
  id: string
  name: string
  /** The manager holds the money, so `paid` and `unpaid` stay 0 and never count toward transfers. */
  manager: boolean
  /** Provider balance the share is based on, in USD; null when Ping predates deposit-based shares. */
  capitalUsd: number | null
  sharePercent: number
  share: number
  paid: number
  unpaid: number
  thisWeek: number
}

/** `profit` is ping + nokosly for the week; `cumulative` counts completed weeks only. */
export type SharingWeek = { week: string; current: boolean; ping: number; nokosly: number; profit: number; cumulative: number }

export type ProfitSharing = {
  generatedAt: string
  enabled: boolean
  startDate: string
  notes: string[]
  completedWeeks: number
  totals: {
    profit: number
    shared: number
    paid: number
    unpaid: number
    thisWeek: number
    /** Completed-week profit contributed by each app. */
    ping: number
    nokosly: number
  }
  partners: SharingPartner[]
  weeks: SharingWeek[]
}
