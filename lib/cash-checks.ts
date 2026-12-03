import { listCashChecks } from '@/lib/cash-check-store'
import type { CashChecks } from '@/lib/cash-check-types'
import { config } from '@/lib/config'
import { getPayoff } from '@/lib/payoff'

export async function getCashChecks(): Promise<CashChecks> {
  const [payoff, checks] = await Promise.all([
    getPayoff(),
    listCashChecks().catch((error: Error) => {
      throw new Error(`Gagal baca DB pantau: ${error.message}`)
    }),
  ])
  return { generatedAt: payoff.generatedAt, expected: payoff.cash.expected, tolerance: config.cashMatchTolerance, checks }
}
