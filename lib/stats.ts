import { buildStats, jakartaClock, type ProviderApiCalls, type ProviderUsage, statsDays } from '@/lib/build-stats'
import { config } from '@/lib/config'
import { startOfTodayInJakarta } from '@/lib/order-types'
import {
  type DayRow,
  loadRawData,
  type NokoslyRaw,
  type PingRaw,
  type ProviderApiRow,
  type ProviderUsageRow,
} from '@/lib/sources'
import { PARTNER_HISTORY_DAYS } from '@/lib/partner-access'
import type { Role } from '@/lib/session'
import type { DailyPoint, Period, ProjectStats, ProviderBalance, Stats } from '@/lib/types'

const NO_PERIOD: Period = { margin: 0, bonus: 0, topup: 0, net: 0, orders: 0 }

/**
 * What a partner may see of one project: every margin figure within PARTNER_HISTORY_DAYS and how many users hold a
 * balance, never the balance amounts nor the week before (8 to 14 days ago).
 */
function projectForPartner(project: ProjectStats): ProjectStats {
  return { ...project, prevWeek: NO_PERIOD, wallets: { total: 0, users: project.wallets.users } }
}

/**
 * A partner sees every margin figure the owner sees for the last 7 days, the 7-day totals and average included, plus
 * provider balances, runway and spend. Older figures (the week before and the older chart days) and the stored user
 * balance amounts never leave the server for them; the hub shows the amounts masked and drops the week comparison.
 */
export function statsForViewer(stats: Stats, role: Role | null): Stats {
  if (role === 'owner') return stats
  const { liabilities } = stats
  return {
    ...stats,
    projects: { ping: projectForPartner(stats.projects.ping), nokosly: projectForPartner(stats.projects.nokosly) },
    total: { ...stats.total, prevWeek: NO_PERIOD },
    liabilities: {
      ping: { total: 0, users: liabilities.ping.users },
      nokosly: { total: 0, users: liabilities.nokosly.users },
      total: 0,
    },
    daily: stats.daily.slice(-PARTNER_HISTORY_DAYS),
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

function toApiCalls(rows: ProviderApiRow[]): ProviderApiCalls[] {
  return rows
    .map((row) => ({ id: providerKey(row.provider), calls: row.calls, ok: row.ok, p95Ms: row.p95_ms }))
    .filter((calls) => !config.excludedProviders.includes(calls.id))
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
  const pingTopup = indexByDay(ping.dailyTopup)
  const nokoTopup = indexByDay(nokosly.dailyTopup)

  const daily: DailyPoint[] = statsDays(jakartaClock(now).today).map((day) => ({
    day,
    ping: pingMargin.get(day)?.value ?? 0,
    nokosly: nokoMargin.get(day)?.value ?? 0,
    pingOrders: pingMargin.get(day)?.orders ?? 0,
    nokoslyOrders: nokoMargin.get(day)?.orders ?? 0,
    pingBonus: pingBonus.get(day)?.value ?? 0,
    nokoslyBonus: nokoBonus.get(day)?.value ?? 0,
    pingTopup: pingTopup.get(day)?.value ?? 0,
    nokoslyTopup: nokoTopup.get(day)?.value ?? 0,
    pingTopupEstimated: pingTopup.get(day)?.estimated ?? 0,
    nokoslyTopupEstimated: nokoTopup.get(day)?.estimated ?? 0,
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
    api: toApiCalls(ping.api),
    fxRate,
  })
}
