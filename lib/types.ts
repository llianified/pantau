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
  /** Average USD per day that completed orders cost this provider over the last 7 days. */
  burnUsdPerDay?: number
  /** Days the latest balance lasts at that pace; null without a fresh balance reading or without any spend. */
  runwayDays?: number | null
  /** Orders created today that have ended: got a code, or were cancelled, expired or failed. */
  done: number
  failed: number
  lowRunway: boolean
  lowSuccess: boolean
  /** How Ping's calls to this provider's API went over the last hour; absent when Ping made none. */
  api?: ProviderApiHealth
}

export type ProviderApiHealth = {
  calls: number
  /** Share of calls that succeeded, 0–1. */
  okRate: number
  /** 95th percentile response time in milliseconds. */
  p95Ms: number
  /** Flags only count once `config.minApiCalls` calls were made, so a quiet hour does not raise them. */
  lowOk: boolean
  slow: boolean
}

/** Counts behind the "masalah" filters of the order and topup pages; null when the count could not be read. */
export type HubAlerts = {
  orderIssues: number | null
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
  /** What paid top-ups left after the gateway fee: the unique code the user paid on top, minus that fee. Can be negative. */
  pingTopup: number
  nokoslyTopup: number
  /** Top-ups of the day whose fee was estimated at `config.cashiFeeRate` because the app stored none. */
  pingTopupEstimated: number
  nokoslyTopupEstimated: number
}

export type Period = {
  margin: number
  bonus: number
  topup: number
  /** margin minus bonus/adjustments credited to user balances, plus what top-ups left after the gateway fee */
  net: number
  orders: number
}

export type ProjectStats = {
  today: Period
  yesterday: Period
  /** The last 7 complete days, today excluded. */
  week: Period
  /** The 7 complete days before `week`, to tell whether the week is up or down. */
  prevWeek: Period
  wallets: { total: number; users: number }
}

export type Stats = {
  generatedAt: string
  today: string
  /** Fraction of the current Jakarta day that has elapsed, 0–1. */
  dayProgress: number
  fxRate: number
  /** Cashi's fee rate assumed for a top-up with no recorded fee, 0–1. */
  cashiFeeRate: number
  /** Sources with at least one top-up in the loaded days whose fee was estimated at `cashiFeeRate`. */
  estimatedTopupFee: OrderSource[]
  projects: Record<OrderSource, ProjectStats>
  total: {
    today: Period
    yesterday: Period
    week: Period
    prevWeek: Period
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
