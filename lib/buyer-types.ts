import type { OrderSource } from '@/lib/order-types'

/** Weekly cohorts on the pembeli panel, the current week included. */
export const BUYER_COHORT_WEEKS = 8

/**
 * Buyers are accounts with at least one completed order. Ping and Nokosly keep separate accounts, so one person buying in
 * both counts twice. Rolling windows end now: "7 hari" is the last 168 hours, "sebelumnya" the 168 before them.
 */
export type BuyerPulse = {
  /** Bought in the last 7 days. */
  active: number
  /** Bought in the 7 days before those. */
  prevActive: number
  /** Made their very first completed order in the last 7 days. */
  newBuyers: number
  /** Bought in the previous 7 days but not in the last 7. */
  lost: number
  /** The margin those lost buyers brought in during the previous 7 days. */
  lostMargin: number
  /** Buyers and margin over the last 30 days, and the margin from the top 10% of each project's buyers by margin. */
  monthBuyers: number
  monthMargin: number
  topMargin: number
}

/** One week's new buyers (Monday, WIB) and how many of them bought again in each week after. */
export type BuyerCohort = {
  week: string
  /** Index 0 is the cohort size; index n counts its buyers who bought in week n after it. Ends at the current week. */
  buyers: number[]
}

/** Counts and sums only; no user rows. */
export type Buyers = {
  generatedAt: string
  pulse: BuyerPulse
  /** topMargin / monthMargin (0–1), null without margin; kept for partners, who get no margin rupiah. */
  topShare: number | null
  /** Oldest first, the current week last. */
  cohorts: BuyerCohort[]
  errors: Partial<Record<OrderSource, string>>
}
