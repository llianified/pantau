/** A friend who receives a transfer. The manager is never listed: their part stays in the business cash, which the gaji page already accounts for. */
export type SharingPartner = {
  id: string
  name: string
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
  /** Combined Ping + Nokosly profit since the start date that the friends' shares are taken from. */
  profit: {
    total: number
    ping: number
    nokosly: number
    thisWeek: number
  }
  /** Sums over friends only. */
  totals: {
    sharePercent: number
    share: number
    paid: number
    unpaid: number
    thisWeek: number
  }
  partners: SharingPartner[]
  weeks: SharingWeek[]
}
