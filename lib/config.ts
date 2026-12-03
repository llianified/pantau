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
  /** Potongan taken off each weekly partner transfer, in percent of its total; 0 until the owner sets SHARING_FEE_PERCENT. */
  sharingFeePercent: Math.min(Math.max(numberFromEnv(process.env.SHARING_FEE_PERCENT, 0), 0), 100),
  /** CashIn's fee per withdrawal; each partner's weekly transfer pays it once. */
  sharingWithdrawFee: Math.max(numberFromEnv(process.env.SHARING_WITHDRAW_FEE, 5_000), 0),
  /** Provider top-up fees as "provider:percent" pairs: smsbower takes 1%, Grizzly 0%, VAK-SMS's invoice ±1.6% (5.08 USDT for $5). */
  topupFees: process.env.TOPUP_FEES || 'vak-sms:1.6,smsbower:1,grizzly-sms:0',
  /**
   * Cashi's QRIS fee as a share of what the user paid, for a top-up that has no recorded fee (every Ping top-up today).
   * 5.7% is what Nokosly's paid cashi top-ups record.
   */
  cashiFeeRate: Math.min(Math.max(numberFromEnv(process.env.CASHI_FEE_PERCENT, 5.7), 0), 100) / 100,
  /** Monthly running costs in USD: Orange VPS BF26-3 $5.99 + SP26-6 $8.88. */
  opsMonthlyUsd: Math.max(numberFromEnv(process.env.OPS_MONTHLY_USD, 14.87), 0),
  /** A cash check whose bank balance is within this many rupiah of posisi's estimate counts as matching. */
  cashMatchTolerance: Math.max(numberFromEnv(process.env.CASH_MATCH_TOLERANCE, 10_000), 0),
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
