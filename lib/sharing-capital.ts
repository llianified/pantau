import type { ProfitSharing } from '@/lib/profit-sharing-types'

export type CapitalState = 'utuh' | 'terpakai' | 'menipis' | 'habis'

/** Share of the starting pool still in provider balance, capped at 1 because extra top-ups are not the friends' money. */
export function capitalRatio(capital: NonNullable<ProfitSharing['capital']>) {
  return Math.min(Math.max(capital.nowUsd / capital.startUsd, 0), 1)
}

export function capitalState(ratio: number): CapitalState {
  if (ratio >= 0.995) return 'utuh'
  if (ratio >= 0.25) return 'terpakai'
  if (ratio >= 0.02) return 'menipis'
  return 'habis'
}

export const CAPITAL_TONE = {
  utuh: 'success',
  terpakai: 'neutral',
  menipis: 'warning',
  habis: 'danger',
} as const satisfies Record<CapitalState, string>
