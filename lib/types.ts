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

export type ProjectStats = {
  today: Period
  yesterday: Period
  /** The last 7 complete days, today excluded. */
  week: Period
  wallets: { total: number; users: number }
}

export type Stats = {
  generatedAt: string
  today: string
  /** Fraction of the current Jakarta day that has elapsed, 0–1. */
  dayProgress: number
  fxRate: number
  projects: Record<OrderSource, ProjectStats>
  total: {
    today: Period
    yesterday: Period
    week: Period
    avgNetPerDay: number
  }
  liabilities: {
    ping: { total: number; users: number }
    nokosly: { total: number; users: number }
    total: number
  }
  providers: ProviderBalance[]
  providersIdr: number
  daily: DailyPoint[]
}
