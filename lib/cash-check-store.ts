import type { CashCheck } from '@/lib/cash-check-types'
import { pantauDb } from '@/lib/db'
import type { Payoff } from '@/lib/payoff-types'

const HISTORY_LIMIT = 52

type CashCheckRecord = {
  id: string | number
  checked_at: Date
  actual: string | number
  expected: string | number
  liabilities: string | number
  providers_idr: string | number
  note: string | null
}

function toCashCheck(row: CashCheckRecord): CashCheck {
  return {
    id: Number(row.id),
    checkedAt: row.checked_at.toISOString(),
    actual: Number(row.actual),
    expected: Number(row.expected),
    liabilities: Number(row.liabilities),
    providersIdr: Number(row.providers_idr),
    note: row.note,
  }
}

export async function listCashChecks(): Promise<CashCheck[]> {
  const rows = await pantauDb()<CashCheckRecord[]>`
    select id, checked_at, actual, expected, liabilities, providers_idr, note
    from cash_checks
    order by checked_at desc
    limit ${HISTORY_LIMIT}
  `
  return rows.map(toCashCheck)
}

/** The check posisi counts the remaining deficit from; null before the first one. */
export async function latestCashCheck(): Promise<CashCheck | null> {
  const [row] = await pantauDb()<CashCheckRecord[]>`
    select id, checked_at, actual, expected, liabilities, providers_idr, note
    from cash_checks
    order by checked_at desc
    limit 1
  `
  return row ? toCashCheck(row) : null
}

/** The estimate is taken from `cash` here on the server, never from what the browser showed. */
export async function insertCashCheck(actual: number, note: string | null, cash: Payoff['cash']): Promise<CashCheck> {
  const [row] = await pantauDb()<CashCheckRecord[]>`
    insert into cash_checks (actual, expected, liabilities, providers_idr, note)
    values (${actual}, ${Math.round(cash.expected)}, ${Math.round(cash.liabilities)}, ${Math.round(cash.providersIdr)}, ${note})
    returning id, checked_at, actual, expected, liabilities, providers_idr, note
  `
  return toCashCheck(row)
}

export async function removeCashCheck(id: number): Promise<boolean> {
  const rows = await pantauDb()`delete from cash_checks where id = ${id} returning id`
  return rows.length > 0
}
