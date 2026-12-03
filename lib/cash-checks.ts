import type { CashCheck, CashChecks } from '@/lib/cash-check-types'
import { config } from '@/lib/config'
import { pantauDb } from '@/lib/db'
import { getPayoff } from '@/lib/payoff'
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

export async function getCashChecks(): Promise<CashChecks> {
  const [payoff, checks] = await Promise.all([
    getPayoff(),
    listCashChecks().catch((error: Error) => {
      throw new Error(`Gagal baca DB pantau: ${error.message}`)
    }),
  ])
  return { generatedAt: payoff.generatedAt, expected: payoff.cash.expected, tolerance: config.cashMatchTolerance, checks }
}
