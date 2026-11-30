export type SharingPartner = {
  id: string
  name: string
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
