import type { OrderSource } from '@/lib/order-types'

export type ProviderBalance = {
  id: string
  name: string
  usd: number
  idr: number
  observedAt: string
}

export type DailyPoint = {
  day: string
  ping: number
  nokosly: number
  pingOrders: number
  nokoslyOrders: number
  pingBonus: number
  nokoslyBonus: number
}

export type Period = {
  margin: number
  bonus: number
  /** margin minus bonus/adjustments credited to user balances */
  net: number
  orders: number
}

export type Wallets = { total: number; users: number }

export type ProjectStats = {
  today: Period
  yesterday: Period
  /** The last 7 complete days, today excluded. */
  week: Period
  wallets: Wallets
}

type Liabilities = {
  ping: Wallets
  nokosly: Wallets
  total: number
}

export type Stats = {
  generatedAt: string
  today: string
  /** First day counted (YYYY-MM-DD); earlier days read as zero. Null when every day counts. */
  since: string | null
  /** Fraction of the current Jakarta day that has elapsed, 0–1. */
  dayProgress: number
  fxRate: number
  projects: Record<OrderSource, ProjectStats>
  total: {
    today: Period
    yesterday: Period
    week: Period
    /** Complete days the week covers: 7, or fewer when `since` falls inside it. */
    weekDays: number
    avgNetPerDay: number
  }
  liabilities: Liabilities
  providers: ProviderBalance[]
  providersIdr: number
  daily: DailyPoint[]
}

/** The hub as a session sees it; a partner's copy leaves out user balances, which are the owner's books. */
export type HubStats = Omit<Stats, 'projects' | 'liabilities'> & {
  projects: Record<OrderSource, Omit<ProjectStats, 'wallets'> & { wallets: Wallets | null }>
  liabilities: Liabilities | null
}
