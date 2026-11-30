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

/**
 * Every order is paid from the mixed deposits in proportion to them, so everyone's money is used at the same rate and runs out
 * together with the pool: a top-up the manager makes later does not take over the friends' part. `upcomingShare` estimates what
 * the friends still earn before the pool is empty, at the margin per dollar so far.
 */
export function capitalSplit(capital: NonNullable<ProfitSharing['capital']>, friendsUsd: number, friendsShare: number) {
  const usedRatio = capital.depositUsd > 0 ? Math.min(capital.usedUsd / capital.depositUsd, 1) : 1
  const managerUsd = Math.max(capital.depositUsd - friendsUsd, 0)
  const remainingUsd = Math.max(capital.depositUsd - capital.usedUsd, 0)
  const upcoming = capital.exhausted || !capital.profitPerUsd ? 0 : remainingUsd * capital.profitPerUsd * friendsShare
  return {
    remainingUsd,
    friends: { depositUsd: friendsUsd, usedUsd: friendsUsd * usedRatio },
    manager: { depositUsd: managerUsd, usedUsd: managerUsd * usedRatio },
    upcomingShare: Math.max(Math.round(upcoming), 0),
  }
}

export const POOL_STATUS = {
  aman: { tone: 'success', label: 'aman' },
  menipis: { tone: 'warning', label: 'perlu top up' },
  habis: { tone: 'danger', label: 'habis' },
} as const satisfies Record<PoolState, { tone: Tone; label: string }>
