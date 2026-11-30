function numberFromEnv(value: string | undefined, fallback: number) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && value !== undefined && value !== '' ? parsed : fallback
}

const salaryPercent = numberFromEnv(process.env.SALARY_PERCENT, 30)
const partnerSince = process.env.PARTNER_SINCE ?? ''

export const config = {
  // Snapshot taken 28 Nov 2026 09.14 WIB: cash Rp11.199.569 + providers Rp547.358 − user balances Rp20.291.429.
  baselineAt: new Date(process.env.BASELINE_AT || '2026-11-28T02:14:00Z'),
  baselineDeficit: numberFromEnv(process.env.BASELINE_DEFICIT, 8_544_502),
  baselineCash: numberFromEnv(process.env.BASELINE_CASH, 11_199_569),
  salaryShare: Math.min(Math.max(salaryPercent, 0), 100) / 100,
  excludedProviders: ['smscode'],
  /** Provider accounts holding the profit-sharing deposits; other providers carry only the manager's money. */
  sharingProviders: (process.env.SHARING_PROVIDERS || 'vak-sms').split(',').map((id) => id.trim()).filter(Boolean),
  /** First WIB day (YYYY-MM-DD) a partner session can see on the hub, order, and topup pages. */
  partnerSince: /^\d{4}-\d{2}-\d{2}$/.test(partnerSince) ? partnerSince : '2026-11-30',
  staleProviderHours: 72,
  fallbackFxRate: 18_400,
  timeZone: 'Asia/Jakarta',
}
