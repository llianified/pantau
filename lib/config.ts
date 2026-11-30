function numberFromEnv(value: string | undefined, fallback: number) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && value !== undefined && value !== '' ? parsed : fallback
}

const salaryPercent = numberFromEnv(process.env.SALARY_PERCENT, 30)

export const config = {
  // Snapshot taken 28 Nov 2026 09.14 WIB: cash Rp11.199.569 + providers Rp547.358 − user balances Rp20.291.429.
  baselineAt: new Date(process.env.BASELINE_AT || '2026-11-28T02:14:00Z'),
  baselineDeficit: numberFromEnv(process.env.BASELINE_DEFICIT, 8_544_502),
  baselineCash: numberFromEnv(process.env.BASELINE_CASH, 11_199_569),
  salaryShare: Math.min(Math.max(salaryPercent, 0), 100) / 100,
  excludedProviders: ['smscode'],
  /** Provider accounts holding the profit-sharing deposits; other providers carry only the manager's money. */
  sharingProviders: (process.env.SHARING_PROVIDERS || 'vak-sms').split(',').map((id) => id.trim()).filter(Boolean),
  staleProviderHours: 72,
  fallbackFxRate: 18_400,
  timeZone: 'Asia/Jakarta',
}
