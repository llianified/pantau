import type { Tone } from '@/components/dashboard/panel'
import type { ProfitSharing } from '@/lib/profit-sharing-types'

export type PoolState = 'aman' | 'menipis' | 'habis'

/** Working balance against everyone's combined deposits; extra top-ups can push it past 1. */
export function poolRatio(pool: NonNullable<ProfitSharing['pool']>) {
  return Math.max(pool.nowUsd / pool.startUsd, 0)
}

export function poolState(ratio: number): PoolState {
  if (ratio >= 0.25) return 'aman'
  if (ratio >= 0.02) return 'menipis'
  return 'habis'
}

export const POOL_STATUS = {
  aman: { tone: 'success', label: 'aman' },
  menipis: { tone: 'warning', label: 'perlu top up' },
  habis: { tone: 'danger', label: 'habis' },
} as const satisfies Record<PoolState, { tone: Tone; label: string }>
