/** One weekly check of the bank account against posisi's cash estimate. */
export type CashCheck = {
  id: number
  checkedAt: string
  /** What the bank account held. */
  actual: number
  /** posisi's cash estimate when the check was saved. */
  expected: number
  liabilities: number
  providersIdr: number
  note: string | null
}

export type CashCheckStatus = 'cocok' | 'kurang' | 'lebih'

export type CashChecks = {
  generatedAt: string
  /** posisi's cash estimate right now, the figure a new check is held against. */
  expected: number
  /** A difference within this many rupiah counts as matching. */
  tolerance: number
  /** Newest first. */
  checks: CashCheck[]
}
