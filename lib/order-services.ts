import { config } from '@/lib/config'
import type { ServiceRank } from '@/lib/order-types'

export const TOP_SERVICES = 5

/** One project's count for one service, before the projects are merged. */
export type ServiceRow = { service: string | null; done: number; failed: number; margin: number }

/**
 * Adds up each service across Ping and Nokosly, which spell names differently ("WhatsApp", "whatsapp "), and keeps the
 * best earners: highest margin first, then most completed orders. A service is flagged like a provider on the hub when
 * its success rate falls under `config.minSuccessRate` after `config.minEndedOrders` of its orders have ended.
 */
export function rankServices(rows: ServiceRow[], limit = TOP_SERVICES): ServiceRank[] {
  const merged = new Map<string, Omit<ServiceRank, 'lowSuccess'>>()
  for (const row of rows) {
    const name = row.service?.trim() || '—'
    const key = name.toLowerCase()
    const total = merged.get(key) ?? { service: name, done: 0, failed: 0, margin: 0 }
    merged.set(key, {
      ...total,
      done: total.done + row.done,
      failed: total.failed + row.failed,
      margin: total.margin + row.margin,
    })
  }

  return [...merged.values()]
    .filter((s) => s.done + s.failed > 0)
    .sort((a, b) => b.margin - a.margin || b.done - a.done || a.service.localeCompare(b.service))
    .slice(0, limit)
    .map((s) => {
      const ended = s.done + s.failed
      return { ...s, lowSuccess: ended >= config.minEndedOrders && s.done / ended < config.minSuccessRate }
    })
}
