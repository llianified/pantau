export type PayoffSince = {
  pingMargin: number
  pingOrders: number
  nokoslyMargin: number
  nokoslyOrders: number
  pingBonus: number
  nokoslyBonus: number
}

export type Payoff = {
  generatedAt: string
  today: string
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
