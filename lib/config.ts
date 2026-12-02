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
  /**
   * Provider accounts holding the profit-sharing deposits, only for Ping deploys that do not name each friend's account yet;
   * newer Ping sends the list itself. Other providers carry only the manager's money.
   */
  sharingProviders: (process.env.SHARING_PROVIDERS || 'vak-sms').split(',').map((id) => id.trim()).filter(Boolean),
  staleProviderHours: 72,
  /** A provider balance that lasts fewer days than this at the last 7 days' pace is flagged on the hub. */
  lowRunwayDays: numberFromEnv(process.env.LOW_RUNWAY_DAYS, 2),
  /** Today's success rate below this is flagged, once at least `minEndedOrders` of today's orders have ended. */
  minSuccessRate: numberFromEnv(process.env.MIN_SUCCESS_PERCENT, 70) / 100,
  minEndedOrders: numberFromEnv(process.env.MIN_ENDED_ORDERS, 10),
  /** A provider API answering fewer of the last hour's calls than this, or slower than `slowApiMs` at p95, is flagged. */
  minApiSuccessRate: numberFromEnv(process.env.MIN_API_SUCCESS_PERCENT, 95) / 100,
  slowApiMs: numberFromEnv(process.env.SLOW_API_MS, 3_000),
  minApiCalls: numberFromEnv(process.env.MIN_API_CALLS, 30),
  fallbackFxRate: 18_400,
  timeZone: 'Asia/Jakarta',
}
