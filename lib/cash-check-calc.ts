import type { CashCheck, CashCheckStatus } from '@/lib/cash-check-types'

export const MAX_NOTE_LENGTH = 200
const MAX_ACTUAL = 1_000_000_000_000

/**
 * Reads a rupiah amount typed the Indonesian way: `11.250.000`, `rp 11.250.000`, `11250000` or `11.250.000,50`
 * (decimals dropped). Returns null for anything that is not a whole amount from 0 up to MAX_ACTUAL.
 */
export function parseRupiahInput(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase().replace(/^rp\.?\s*/, '').replace(/[\s.]/g, '')
  const match = cleaned.match(/^(\d+)(?:,\d{1,2})?$/)
  if (!match) return null
  const value = Number(match[1])
  return Number.isSafeInteger(value) && value <= MAX_ACTUAL ? value : null
}

export function cleanNote(raw: string): string | null {
  const note = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NOTE_LENGTH)
  return note === '' ? null : note
}

/** Bank balance minus the estimate: negative means money left the account beyond the salary rule. */
export function cashDifference(check: Pick<CashCheck, 'actual' | 'expected'>) {
  return check.actual - check.expected
}

export function cashStatus(difference: number, tolerance: number): CashCheckStatus {
  if (Math.abs(difference) <= tolerance) return 'cocok'
  return difference < 0 ? 'kurang' : 'lebih'
}

export type CashCheckRow = CashCheck & {
  difference: number
  status: CashCheckStatus
  /** How far the difference moved since the previous check; null for the first one. */
  shift: number | null
}

/** `checks` newest first, as stored; each row compares itself with the check before it. */
export function cashCheckRows(checks: CashCheck[], tolerance: number): CashCheckRow[] {
  return checks.map((check, index) => {
    const difference = cashDifference(check)
    const previous = checks[index + 1]
    return {
      ...check,
      difference,
      status: cashStatus(difference, tolerance),
      shift: previous ? difference - cashDifference(previous) : null,
    }
  })
}
