import type postgres from 'postgres'
import { dayInJakarta } from '@/lib/busy-hours-calc'
import { BUSY_HOURS_DAYS, type BusyDay, type BusyHours } from '@/lib/busy-hours-types'
import { config } from '@/lib/config'
import { nokoslyDb, pingDb } from '@/lib/db'
import { addDays } from '@/lib/format'
import type { OrderSource } from '@/lib/order-types'
import { PARTNER_HISTORY_DAYS } from '@/lib/partner-access'
import type { Role } from '@/lib/session'

type CellRow = { day: string; hour: number; orders: number }

// Both projects keep orders in an `orders` table with created_at, so one aggregate serves both.
async function loadCells(sql: postgres.Sql, since: Date): Promise<CellRow[]> {
  const rows = await sql<CellRow[]>`
    select to_char(o.created_at::timestamptz at time zone ${config.timeZone}, 'YYYY-MM-DD') as day,
      extract(hour from o.created_at::timestamptz at time zone ${config.timeZone})::int as hour,
      count(*)::int as orders
    from orders o
    where o.created_at >= ${since}
    group by 1, 2`
  return [...rows]
}

const SOURCES: Record<OrderSource, { db: () => postgres.Sql; label: string }> = {
  ping: { db: pingDb, label: 'Ping' },
  nokosly: { db: nokoslyDb, label: 'Nokosly' },
}

/** Orders per WIB day and hour over the last BUSY_HOURS_DAYS days, today included, Ping and Nokosly added together. */
export async function getBusyHours(now = new Date()): Promise<BusyHours> {
  const today = dayInJakarta(now)
  const firstDay = addDays(today, -(BUSY_HOURS_DAYS - 1))
  const since = new Date(`${firstDay}T00:00:00+07:00`)
  const days: BusyDay[] = Array.from({ length: BUSY_HOURS_DAYS }, (_, i) => ({
    day: addDays(firstDay, i),
    hours: Array<number>(24).fill(0),
  }))
  const byDay = new Map(days.map((d) => [d.day, d]))

  const errors: BusyHours['errors'] = {}
  const results = await Promise.all(
    (Object.keys(SOURCES) as OrderSource[]).map(async (source) => {
      try {
        return await loadCells(SOURCES[source].db(), since)
      } catch (error) {
        console.error(`[jam-ramai] ${source} failed:`, error)
        errors[source] = `Gagal baca DB ${SOURCES[source].label}: ${error instanceof Error ? error.message : 'gagal'}`
        return null
      }
    }),
  )
  if (results.every((rows) => rows === null)) throw new Error(Object.values(errors).join(' · '))

  for (const row of results.flatMap((rows) => rows ?? [])) {
    const day = byDay.get(row.day)
    if (day && row.hour >= 0 && row.hour < 24) day.hours[row.hour] += row.orders
  }

  return { generatedAt: now.toISOString(), days, errors }
}

/** A partner sees the heatmap built from PARTNER_HISTORY_DAYS only; the older days never leave the server for them. */
export function busyHoursForViewer(data: BusyHours, role: Role | null): BusyHours {
  if (role === 'owner') return data
  return { ...data, days: data.days.slice(-PARTNER_HISTORY_DAYS) }
}
