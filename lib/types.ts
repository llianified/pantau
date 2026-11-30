import type { OrderSource } from '@/lib/order-types'

export type ProviderBalance = {
  id: string
  name: string
  usd: number
  idr: number
  observedAt: string
}

/** Usage of one provider account, Ping and Nokosly together. */
export type ProviderHealth = {
  id: string
  name: string
  /** Average USD per day that completed orders cost this provider over the last 7 days; left out for partners. */
  burnUsdPerDay?: number
  /**
   * Days the latest balance lasts at that pace; null without a fresh balance reading or without any spend. Left out for
   * partners: with the balance they see, it would give the spend back. They only get `lowRunway`.
   */
  runwayDays?: number | null
  /** Orders created today that have ended: got a code, or were cancelled, expired or failed. */
  done: number
  failed: number
  lowRunway: boolean
  lowSuccess: boolean
}

/** Counts behind the "masalah" filters of the order and topup pages; null when the count could not be read. */
export type HubAlerts = {
  orderIssues: number | null
  /** Left out for partners, who cannot open the topup page. */
  topupIssues?: number | null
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
  providerHealth: ProviderHealth[]
  /** Only filled for the hub; null elsewhere. */
  alerts: HubAlerts | null
  daily: DailyPoint[]
}
