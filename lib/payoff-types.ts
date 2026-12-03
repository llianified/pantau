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
  /** Deficit still to pay off; negative once the position is plus. Counted from the latest cash check when there is one. */
  remaining: number
  /** Baseline deficit minus `remaining`: the salary-rule payoff plus whatever the latest cash check corrected. */
  paid: number
  /**
   * The latest cash check, pantau's own record of the bank balance. It overrides what ping and nokosly imply: the deficit
   * at the check is user balances − providers − the bank balance, and only the flows after it come from the two apps.
   */
  reconciled: {
    at: string
    actual: number
    /** `remaining` minus what the salary rule alone would leave; positive means the bank held less than the rule implies. */
    correction: number
  } | null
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
