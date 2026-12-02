import { config } from '@/lib/config'
import type { CountryRank, ServiceRank } from '@/lib/order-types'

export const TOP_SERVICES = 5
export const TOP_COUNTRIES = 5

type Tally = { done: number; failed: number; margin: number }

/** One project's count for one service, before the projects are merged. */
export type ServiceRow = Tally & { service: string | null }

/** One project's count for one country, before the projects are merged. */
export type CountryRow = Tally & { country: string | null; iso: string | null }

function isLowSuccess({ done, failed }: Tally) {
  const ended = done + failed
  return ended >= config.minEndedOrders && done / ended < config.minSuccessRate
}

function addTally<T extends Tally>(merged: Map<string, T>, key: string, fresh: () => T, row: Tally) {
  const total = merged.get(key) ?? fresh()
  merged.set(key, {
    ...total,
    done: total.done + row.done,
    failed: total.failed + row.failed,
    margin: total.margin + row.margin,
  })
}

/** Highest margin first, then most completed orders, then by name; entries with nothing ended yet are dropped. */
function topTallies<T extends Tally>(merged: Map<string, T>, nameOf: (entry: T) => string, limit: number) {
  return [...merged.values()]
    .filter((entry) => entry.done + entry.failed > 0)
    .sort((a, b) => b.margin - a.margin || b.done - a.done || nameOf(a).localeCompare(nameOf(b)))
    .slice(0, limit)
    .map((entry) => ({ ...entry, lowSuccess: isLowSuccess(entry) }))
}

/**
 * Adds up each service across Ping and Nokosly, which spell names differently ("WhatsApp", "whatsapp "), and keeps the
 * best earners: highest margin first, then most completed orders. A service is flagged like a provider on the hub when
 * its success rate falls under `config.minSuccessRate` after `config.minEndedOrders` of its orders have ended.
 */
export function rankServices(rows: ServiceRow[], limit = TOP_SERVICES): ServiceRank[] {
  const merged = new Map<string, Omit<ServiceRank, 'lowSuccess'>>()
  for (const row of rows) {
    const name = row.service?.trim() || '—'
    addTally(merged, name.toLowerCase(), () => ({ service: name, done: 0, failed: 0, margin: 0 }), row)
  }
  return topTallies(merged, (s) => s.service, limit)
}

/**
 * Ranks countries the same way. They are merged on their ISO code when there is one, since the projects may name the
 * same country differently, and on the lower-cased name otherwise.
 */
export function rankCountries(rows: CountryRow[], limit = TOP_COUNTRIES): CountryRank[] {
  const merged = new Map<string, Omit<CountryRank, 'lowSuccess'>>()
  for (const row of rows) {
    const iso = row.iso?.trim().toUpperCase() || null
    const name = row.country?.trim() || iso || '—'
    addTally(merged, iso ?? name.toLowerCase(), () => ({ country: name, iso, done: 0, failed: 0, margin: 0 }), row)
  }
  return topTallies(merged, (c) => c.country, limit)
}
