import { config } from '@/lib/config'
import { addDays } from '@/lib/format'
import type { OrderSource } from '@/lib/order-types'
import type {
  DailyPoint,
  Period,
  ProjectStats,
  ProviderApiHealth,
  ProviderBalance,
  ProviderHealth,
  Stats,
} from '@/lib/types'

export const CHART_DAYS = 14
export const WEEK_DAYS = 7

/** One provider's usage from one source, keyed like `ProviderBalance.id`. */
export type ProviderUsage = { id: string; name: string; spentUsd: number; done: number; failed: number }

/** Ping's API calls to one provider over the last hour, keyed like `ProviderBalance.id`. */
export type ProviderApiCalls = { id: string; calls: number; ok: number; p95Ms: number }

export function buildApiHealth({ calls, ok, p95Ms }: ProviderApiCalls): ProviderApiHealth {
  const okRate = calls > 0 ? ok / calls : 1
  const enough = calls >= config.minApiCalls
  return {
    calls,
    okRate,
    p95Ms,
    lowOk: enough && okRate < config.minApiSuccessRate,
    slow: enough && p95Ms > config.slowApiMs,
  }
}

/** Joins each provider's spend and today's outcomes (Ping + Nokosly) with its balance; busiest providers first. */
export function buildProviderHealth(
  providers: ProviderBalance[],
  usage: ProviderUsage[],
  api: ProviderApiCalls[] = [],
): ProviderHealth[] {
  const totals = new Map<string, ProviderUsage>()
  for (const p of providers) totals.set(p.id, { id: p.id, name: p.name, spentUsd: 0, done: 0, failed: 0 })
  for (const u of usage) {
    const total = totals.get(u.id) ?? { id: u.id, name: u.name, spentUsd: 0, done: 0, failed: 0 }
    totals.set(u.id, { ...total, spentUsd: total.spentUsd + u.spentUsd, done: total.done + u.done, failed: total.failed + u.failed })
  }

  return [...totals.values()]
    .map((total) => {
      const balance = providers.find((p) => p.id === total.id)
      const burnUsdPerDay = total.spentUsd / WEEK_DAYS
      const runwayDays = balance && burnUsdPerDay > 0 ? Math.max(0, balance.usd) / burnUsdPerDay : null
      const ended = total.done + total.failed
      const calls = api.find((a) => a.id === total.id)
      return {
        id: total.id,
        name: total.name,
        burnUsdPerDay,
        runwayDays,
        done: total.done,
        failed: total.failed,
        lowRunway: runwayDays !== null && runwayDays < config.lowRunwayDays,
        lowSuccess: ended >= config.minEndedOrders && total.done / ended < config.minSuccessRate,
        ...(calls && { api: buildApiHealth(calls) }),
      }
    })
    .sort((a, b) => b.burnUsdPerDay - a.burnUsdPerDay || b.done + b.failed - (a.done + a.failed))
}

export function jakartaClock(now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: config.timeZone }).format(now)
  const start = new Date(`${today}T00:00:00+07:00`).getTime()
  const dayProgress = Math.min(Math.max((now.getTime() - start) / 86_400_000, 0), 1)
  return { today, dayProgress }
}

/** Today and the 14 complete days before it: this week and the week before, both whole, for the trend. */
export const LOADED_DAYS = 2 * WEEK_DAYS + 1

/** Days the stats are built from, oldest first; the chart shows only the last `CHART_DAYS` of them. */
export function statsDays(today: string) {
  return Array.from({ length: LOADED_DAYS }, (_, i) => addDays(today, i - LOADED_DAYS + 1))
}

/** A day's net for one source: margin, minus bonus, plus what top-ups left after the gateway fee. */
export function dayNet(point: DailyPoint, source: OrderSource) {
  return source === 'ping'
    ? point.ping - point.pingBonus + point.pingTopup
    : point.nokosly - point.nokoslyBonus + point.nokoslyTopup
}

function period(points: DailyPoint[], source: OrderSource): Period {
  const sum = (pick: (d: DailyPoint) => number) => points.reduce((total, d) => total + pick(d), 0)
  const margin = sum((d) => d[source])
  const bonus = sum((d) => (source === 'ping' ? d.pingBonus : d.nokoslyBonus))
  const topup = sum((d) => (source === 'ping' ? d.pingTopup : d.nokoslyTopup))
  const orders = sum((d) => (source === 'ping' ? d.pingOrders : d.nokoslyOrders))
  return { margin, bonus, topup, net: margin - bonus + topup, orders }
}

function addPeriods(a: Period, b: Period): Period {
  return {
    margin: a.margin + b.margin,
    bonus: a.bonus + b.bonus,
    topup: a.topup + b.topup,
    net: a.net + b.net,
    orders: a.orders + b.orders,
  }
}

export function buildStats({
  now,
  daily,
  wallets,
  providers,
  usage,
  api = [],
  fxRate,
  cashiFeeRate = config.cashiFeeRate,
}: {
  now: Date
  daily: DailyPoint[]
  wallets: Record<OrderSource, { total: number; users: number }>
  providers: ProviderBalance[]
  usage: ProviderUsage[]
  api?: ProviderApiCalls[]
  fxRate: number
  cashiFeeRate?: number
}): Stats {
  const { today, dayProgress } = jakartaClock(now)
  const todayPoints = daily.filter((d) => d.day === today)
  const yesterdayPoints = daily.filter((d) => d.day === addDays(today, -1))
  const weekPoints = daily.filter((d) => d.day < today && d.day >= addDays(today, -WEEK_DAYS))
  const prevWeekPoints = daily.filter((d) => d.day < addDays(today, -WEEK_DAYS) && d.day >= addDays(today, -2 * WEEK_DAYS))

  const project = (source: OrderSource): ProjectStats => ({
    today: period(todayPoints, source),
    yesterday: period(yesterdayPoints, source),
    week: period(weekPoints, source),
    prevWeek: period(prevWeekPoints, source),
    wallets: wallets[source],
  })

  const projects = { ping: project('ping'), nokosly: project('nokosly') }
  const week = addPeriods(projects.ping.week, projects.nokosly.week)

  return {
    generatedAt: now.toISOString(),
    today,
    dayProgress,
    fxRate,
    cashiFeeRate,
    estimatedTopupFee: (['ping', 'nokosly'] as const).filter((source) =>
      daily.some((d) => (source === 'ping' ? d.pingTopupEstimated : d.nokoslyTopupEstimated) > 0),
    ),
    projects,
    total: {
      today: addPeriods(projects.ping.today, projects.nokosly.today),
      yesterday: addPeriods(projects.ping.yesterday, projects.nokosly.yesterday),
      week,
      prevWeek: addPeriods(projects.ping.prevWeek, projects.nokosly.prevWeek),
      avgNetPerDay: week.net / WEEK_DAYS,
    },
    liabilities: {
      ping: wallets.ping,
      nokosly: wallets.nokosly,
      total: wallets.ping.total + wallets.nokosly.total,
    },
    providers,
    providersIdr: providers.reduce((sum, p) => sum + p.idr, 0),
    providerHealth: buildProviderHealth(providers, usage, api),
    alerts: null,
    daily: daily.slice(-CHART_DAYS),
  }
}
