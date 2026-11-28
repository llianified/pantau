import { config } from '@/lib/config'
import { addDays } from '@/lib/format'
import type { OrderSource } from '@/lib/order-types'
import type { DailyPoint, Period, ProjectStats, ProviderBalance, Stats } from '@/lib/types'

export const CHART_DAYS = 14
export const WEEK_DAYS = 7

export function jakartaClock(now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: config.timeZone }).format(now)
  const start = new Date(`${today}T00:00:00+07:00`).getTime()
  const dayProgress = Math.min(Math.max((now.getTime() - start) / 86_400_000, 0), 1)
  return { today, dayProgress }
}

export function chartDays(today: string) {
  return Array.from({ length: CHART_DAYS }, (_, i) => addDays(today, i - CHART_DAYS + 1))
}

function period(points: DailyPoint[], source: OrderSource): Period {
  const margin = points.reduce((sum, d) => sum + d[source], 0)
  const bonus = points.reduce((sum, d) => sum + (source === 'ping' ? d.pingBonus : d.nokoslyBonus), 0)
  const orders = points.reduce((sum, d) => sum + (source === 'ping' ? d.pingOrders : d.nokoslyOrders), 0)
  return { margin, bonus, net: margin - bonus, orders }
}

function addPeriods(a: Period, b: Period): Period {
  return { margin: a.margin + b.margin, bonus: a.bonus + b.bonus, net: a.net + b.net, orders: a.orders + b.orders }
}

export function buildStats({
  now,
  daily,
  wallets,
  providers,
  fxRate,
}: {
  now: Date
  daily: DailyPoint[]
  wallets: Record<OrderSource, { total: number; users: number }>
  providers: ProviderBalance[]
  fxRate: number
}): Stats {
  const { today, dayProgress } = jakartaClock(now)
  const todayPoints = daily.filter((d) => d.day === today)
  const yesterdayPoints = daily.filter((d) => d.day === addDays(today, -1))
  const weekPoints = daily.filter((d) => d.day < today && d.day >= addDays(today, -WEEK_DAYS))

  const project = (source: OrderSource): ProjectStats => ({
    today: period(todayPoints, source),
    yesterday: period(yesterdayPoints, source),
    week: period(weekPoints, source),
    wallets: wallets[source],
  })

  const projects = { ping: project('ping'), nokosly: project('nokosly') }
  const week = addPeriods(projects.ping.week, projects.nokosly.week)

  return {
    generatedAt: now.toISOString(),
    today,
    dayProgress,
    fxRate,
    projects,
    total: {
      today: addPeriods(projects.ping.today, projects.nokosly.today),
      yesterday: addPeriods(projects.ping.yesterday, projects.nokosly.yesterday),
      week,
      avgNetPerDay: week.net / WEEK_DAYS,
    },
    liabilities: {
      ping: wallets.ping,
      nokosly: wallets.nokosly,
      total: wallets.ping.total + wallets.nokosly.total,
    },
    providers,
    providersIdr: providers.reduce((sum, p) => sum + p.idr, 0),
    daily,
  }
}
