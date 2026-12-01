export type PayoffSince = {
  pingMargin: number
  pingOrders: number
  nokoslyMargin: number
  nokoslyOrders: number
  pingBonus: number
  nokoslyBonus: number
}

/** A payoff target: a share of the baseline deficit, whether it is reached, and the projected day it will be. */
export type PayoffMilestone = {
  share: number
  /** Rupiah of the deficit this target covers. */
  target: number
  /** Rupiah still missing to reach it; 0 once reached. */
  short: number
  reached: boolean
  eta: string | null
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
  milestones: PayoffMilestone[]
  /** `ready`: yesterday left salary to take, i.e. `allowed` is above zero. */
  salaryToday: { allowed: number; fromNet: number; running: number; runningNet: number; ready: boolean }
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
