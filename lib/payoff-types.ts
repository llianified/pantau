export type PayoffSince = {
  pingMargin: number
  pingOrders: number
  nokoslyMargin: number
  nokoslyOrders: number
  pingBonus: number
  nokoslyBonus: number
  /** What paid top-ups left after the gateway fee; negative when the fee is larger than the unique codes. */
  pingTopup: number
  nokoslyTopup: number
  /** Whether any top-up since the baseline had its fee estimated at `cashiFeeRate`. */
  topupFeeEstimated: boolean
}

export type Payoff = {
  generatedAt: string
  today: string
  /** Cashi's fee rate assumed for a top-up with no recorded fee, 0–1. */
  cashiFeeRate: number
  baseline: { at: string; deficit: number; cash: number }
  salaryShare: number
  since: PayoffSince & {
    netMargin: number
    salary: number
    payoff: number
  }
  /** Deficit still to pay off; negative once the position is plus. */
  remaining: number
  isPlus: boolean
  progress: number
  salaryToday: { allowed: number; fromNet: number; running: number; runningNet: number }
  projection: {
    avgNetPerDay: number
    payoffPerDay: number
    salaryPerMonth: number
    daysLeft: number | null
    eta: string | null
  }
  cash: {
    liabilities: number
    providersIdr: number
    /** Cash the bank account should hold if salary was only taken by the rule. */
    expected: number
  }
}
