import type { OrderSource } from '@/lib/order-types'

/** How far back the owner's heatmap reaches, today included: four of each weekday. A partner gets PARTNER_HISTORY_DAYS. */
export const BUSY_HOURS_DAYS = 28

/** One WIB day: orders created in each of its 24 hours, Ping and Nokosly together, every status counted. */
export type BusyDay = { day: string; hours: number[] }

/** Orders per WIB day and hour for the jam ramai heatmap. Counts only; no order rows. */
export type BusyHours = {
  generatedAt: string
  /** Oldest first, today last; days without orders are all zeros, so each one counts as a sample. */
  days: BusyDay[]
  /** A project whose database could not be read; the heatmap then shows the other one only. */
  errors: Partial<Record<OrderSource, string>>
}
