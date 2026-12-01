import { buildStats, chartDays, jakartaClock, type ProviderUsage } from '@/lib/build-stats'
import { config } from '@/lib/config'
import { startOfTodayInJakarta } from '@/lib/order-types'
import { type DayRow, loadRawData, type NokoslyRaw, type PingRaw, type ProviderUsageRow } from '@/lib/sources'
import type { Role } from '@/lib/session'
import type { DailyPoint, Period, ProjectStats, ProviderBalance, ProviderHealth, Stats } from '@/lib/types'

const EMPTY_PERIOD: Period = { margin: 0, bonus: 0, net: 0, orders: 0 }
const EMPTY_PROJECT: ProjectStats = { today: EMPTY_PERIOD, yesterday: EMPTY_PERIOD, week: EMPTY_PERIOD, wallets: { total: 0, users: 0 } }

/**
 * What a partner may see of one project: today's numbers and how many users hold a balance, never the 7-day totals or
 * the balance amounts.
 */
function projectForPartner(project: ProjectStats): ProjectStats {
  return { ...EMPTY_PROJECT, today: project.today, wallets: { total: 0, users: project.wallets.users } }
}

/** A partner gets how each provider performs today and whether its balance runs low, never how much it spends. */
function healthForPartner(health: ProviderHealth[]): ProviderHealth[] {
  return health
    .map(({ id, name, done, failed, lowRunway, lowSuccess }) => ({ id, name, done, failed, lowRunway, lowSuccess }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * A partner sees margin one day at a time: today, yesterday and the daily chart. The 7-day totals and average, the
 * stored user balance amounts and provider spend never leave the server for them; the hub shows those as masked.
 */
export function statsForViewer(stats: Stats, role: Role | null): Stats {
  if (role === 'owner') return stats
  const { liabilities } = stats
  return {
    ...stats,
    projects: { ping: projectForPartner(stats.projects.ping), nokosly: projectForPartner(stats.projects.nokosly) },
    total: { ...stats.total, week: EMPTY_PERIOD, avgNetPerDay: 0 },
    liabilities: {
      ping: { total: 0, users: liabilities.ping.users },
      nokosly: { total: 0, users: liabilities.nokosly.users },
      total: 0,
    },
    providerHealth: healthForPartner(stats.providerHealth),
  }
}

export function providerKey(id: string) {
  return id.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/sms$/, '')
}

export function providerLabel(id: string) {
  return id
    .split(/[-_]/)
    .map((part) => (part.length <= 3 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1)))
    .join('-')
}

function mergeProviders(ping: PingRaw['providers'], nokosly: NokoslyRaw['providers'], fxRate: number): ProviderBalance[] {
  const latest = new Map<string, ProviderBalance>()
  const staleBefore = Date.now() - config.staleProviderHours * 3600 * 1000
  const readings = [
    ...nokosly.map((p) => ({ id: p.id, name: p.name, usd: p.usd, at: p.checked_at })),
    ...ping.map((p) => ({ id: p.provider, name: providerLabel(p.provider), usd: p.usd, at: p.observed_at })),
  ]

  for (const reading of readings) {
    const key = providerKey(reading.id)
    if (config.excludedProviders.includes(key) || !reading.at) continue
    const at = new Date(reading.at)
    if (at.getTime() < staleBefore) continue
    const existing = latest.get(key)
    if (existing && new Date(existing.observedAt) >= at) continue
    latest.set(key, {
      id: key,
      name: existing?.name ?? reading.name,
      usd: reading.usd,
      idr: reading.usd * fxRate,
      observedAt: at.toISOString(),
    })
  }
  return [...latest.values()].sort((a, b) => b.usd - a.usd)
}

function toUsage(rows: ProviderUsageRow[], names: Map<string, string>): ProviderUsage[] {
  return rows
    .map((row) => ({
      id: providerKey(row.provider),
      name: names.get(row.provider) ?? providerLabel(row.provider),
      spentUsd: row.spent_usd,
      done: row.done,
      failed: row.failed,
    }))
    .filter((usage) => !config.excludedProviders.includes(usage.id))
}

function indexByDay(rows: DayRow[]) {
  return new Map(rows.map((r) => [r.day, r]))
}

export async function getStats(): Promise<Stats> {
  const now = new Date()
  const { ping, nokosly } = await loadRawData(startOfTodayInJakarta(now))
  const fxRate = nokosly.fxRate ?? config.fallbackFxRate

  const pingMargin = indexByDay(ping.dailyMargin)
  const pingBonus = indexByDay(ping.dailyBonus)
  const nokoMargin = indexByDay(nokosly.dailyMargin)
  const nokoBonus = indexByDay(nokosly.dailyBonus)

  const daily: DailyPoint[] = chartDays(jakartaClock(now).today).map((day) => ({
    day,
    ping: pingMargin.get(day)?.value ?? 0,
    nokosly: nokoMargin.get(day)?.value ?? 0,
    pingOrders: pingMargin.get(day)?.orders ?? 0,
    nokoslyOrders: nokoMargin.get(day)?.orders ?? 0,
    pingBonus: pingBonus.get(day)?.value ?? 0,
    nokoslyBonus: nokoBonus.get(day)?.value ?? 0,
  }))

  return buildStats({
    now,
    daily,
    wallets: { ping: ping.wallets, nokosly: nokosly.wallets },
    providers: mergeProviders(ping.providers, nokosly.providers, fxRate),
    usage: [
      ...toUsage(ping.usage, new Map()),
      ...toUsage(nokosly.usage, new Map(nokosly.providers.map((p) => [p.id, p.name]))),
    ],
    fxRate,
  })
}
