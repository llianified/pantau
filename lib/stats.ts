import { buildStats, chartDays, jakartaClock } from '@/lib/build-stats'
import { config } from '@/lib/config'
import { type DayRow, loadRawData, type NokoslyRaw, type PingRaw } from '@/lib/sources'
import type { DailyPoint, ProviderBalance, Stats } from '@/lib/types'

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

function indexByDay(rows: DayRow[]) {
  return new Map(rows.map((r) => [r.day, r]))
}

export async function getStats(): Promise<Stats> {
  const now = new Date()
  const { ping, nokosly } = await loadRawData()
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
    fxRate,
  })
}
