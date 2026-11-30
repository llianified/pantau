export type SharingPartner = {
  id: string
  name: string
  sharePercent: number
  share: number
  paid: number
  unpaid: number
  thisWeek: number
}

export type SharingWeek = { week: string; current: boolean; profit: number; cumulative: number }

export type ProfitSharing = {
  generatedAt: string
  enabled: boolean
  startDate: string
  notes: string[]
  completedWeeks: number
  totals: { profit: number; shared: number; paid: number; unpaid: number; thisWeek: number }
  partners: SharingPartner[]
  weeks: SharingWeek[]
}
