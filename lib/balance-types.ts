import type { OrderSource } from '@/lib/order-types'

/**
 * Activity = days since the user's latest order or top-up attempt.
 * lib/balances.ts mirrors these thresholds in SQL; keep both in sync.
 */
export const ACTIVITY_BUCKETS = [
  { id: 'aktif', label: 'aktif', range: '≤ 7 hari', maxDays: 7 },
  { id: 'melambat', label: 'melambat', range: '8–30 hari', maxDays: 30 },
  { id: 'pasif', label: 'pasif', range: '31–60 hari', maxDays: 60 },
  { id: 'dorman', label: 'dorman', range: '> 60 hari', maxDays: Number.POSITIVE_INFINITY },
  { id: 'nihil', label: 'tanpa transaksi', range: 'belum pernah', maxDays: null },
] as const

export type ActivityId = (typeof ACTIVITY_BUCKETS)[number]['id']

export const SIZE_BUCKETS = [
  { id: 'receh', label: '< 1rb', below: 1_000 },
  { id: 'kecil', label: '1–5rb', below: 5_000 },
  { id: 'sedang', label: '5–25rb', below: 25_000 },
  { id: 'besar', label: '25–100rb', below: 100_000 },
  { id: 'jumbo', label: '≥ 100rb', below: Number.POSITIVE_INFINITY },
] as const

export type SizeId = (typeof SIZE_BUCKETS)[number]['id']

/** Balances below this are "small": receh + kecil. */
export const SMALL_BALANCE_BELOW = 5_000
/** Idle longer than this counts as "mengendap": pasif + dorman. */
export const IDLE_AFTER_DAYS = 30
/** Age histogram groups idle days per week; the last bin holds everything older. */
export const AGE_WEEKS = 12

export const IDLE_ACTIVITIES: ActivityId[] = ['pasif', 'dorman']
export const SMALL_SIZES: SizeId[] = ['receh', 'kecil']

export type BalanceCell = { activity: ActivityId; size: SizeId; users: number; total: number }

/** week 0 = idle 0–6 days … week AGE_WEEKS = idle AGE_WEEKS*7 days or longer. */
export type AgeBin = { week: number; users: number; total: number; small: number }

export type SourceBalances = { cells: BalanceCell[]; ages: AgeBin[] }

export type BalanceAnalytics = {
  generatedAt: string
  sources: Record<OrderSource, SourceBalances | null>
  errors: Partial<Record<OrderSource, string>>
}

export function classifyActivity(idleDays: number | null): ActivityId {
  if (idleDays === null) return 'nihil'
  for (const bucket of ACTIVITY_BUCKETS) {
    if (bucket.maxDays !== null && idleDays <= bucket.maxDays) return bucket.id
  }
  return 'dorman'
}

export function classifySize(balance: number): SizeId {
  return SIZE_BUCKETS.find((bucket) => balance < bucket.below)?.id ?? 'jumbo'
}
