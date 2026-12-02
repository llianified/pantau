import type { Finance, FinancePeriod } from '@/lib/finance-types'
import type { Role } from '@/lib/session'

function financePeriodForPartner(period: FinancePeriod): FinancePeriod {
  return {
    ...period,
    topups: { ...period.topups, paidAmount: null },
  }
}

/**
 * Partners keep the operational top-up conversion figures (rate and counts), but never receive
 * top-up rupiah totals or daily top-up amounts. Sales and bonus figures remain visible.
 */
export function financeForViewer(finance: Finance, role: Role): Finance {
  if (role === 'owner') return finance

  return {
    ...finance,
    periods: {
      'hari-ini': financePeriodForPartner(finance.periods['hari-ini']),
      '7-hari': financePeriodForPartner(finance.periods['7-hari']),
      '30-hari': financePeriodForPartner(finance.periods['30-hari']),
    },
    daily: finance.daily.map((day) => ({ ...day, topupAmount: null })),
  }
}
