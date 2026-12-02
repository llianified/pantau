import type { BusyDay } from '@/lib/busy-hours-types'
import { config } from '@/lib/config'
import { hourInJakarta } from '@/lib/order-hours'

/** Monday first, the way the week reads in Indonesia. */
export const WEEKDAYS = ['sen', 'sel', 'rab', 'kam', 'jum', 'sab', 'min'] as const

export type BusyLevel = 0 | 1 | 2 | 3 | 4

export type BusyCell = {
  weekday: number
  hour: number
  /** Average orders in this hour on this weekday. */
  average: number
  /** How many days went into the average. */
  samples: number
  level: BusyLevel
}

export type BusyGrid = {
  /** Seven rows, Monday first, of 24 hours each. */
  rows: BusyCell[][]
  /** The busiest weekday and hour; null when there were no orders at all. */
  peak: BusyCell | null
  /** Hours of the day by average orders across every weekday. */
  busiestHour: number | null
  quietestHour: number | null
}

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: config.timeZone })

/** The WIB day, as YYYY-MM-DD. */
export function dayInJakarta(at: Date | string | number) {
  return dayFormat.format(new Date(at))
}

/** Monday-first weekday of a YYYY-MM-DD day: 0 is Monday, 6 is Sunday. */
export function weekdayIndex(day: string) {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7
}

/**
 * Averages each weekday and hour over the days given. Today counts only for the hours already over, so a morning
 * view does not drag today's weekday down with hours that have not happened yet.
 */
export function buildBusyGrid(days: BusyDay[], now: Date | string): BusyGrid {
  const today = dayInJakarta(now)
  const currentHour = hourInJakarta(now)
  const sums = Array.from({ length: 7 }, () => Array<number>(24).fill(0))
  const samples = Array.from({ length: 7 }, () => Array<number>(24).fill(0))

  for (const { day, hours } of days) {
    if (day > today) continue
    const weekday = weekdayIndex(day)
    for (let hour = 0; hour < 24; hour++) {
      if (day === today && hour >= currentHour) continue
      sums[weekday][hour] += hours[hour] ?? 0
      samples[weekday][hour] += 1
    }
  }

  const averages = sums.map((row, w) => row.map((sum, h) => (samples[w][h] > 0 ? sum / samples[w][h] : 0)))
  const max = Math.max(0, ...averages.flat())

  let peak: BusyCell | null = null
  const rows = averages.map((row, weekday) =>
    row.map((average, hour) => {
      const level = (max > 0 && average > 0 ? Math.max(1, Math.ceil((average / max) * 4)) : 0) as BusyLevel
      const cell: BusyCell = { weekday, hour, average, samples: samples[weekday][hour], level }
      if (average > 0 && average > (peak?.average ?? 0)) peak = cell
      return cell
    }),
  )

  const hourly = Array.from({ length: 24 }, (_, hour) => {
    let sum = 0
    let count = 0
    for (let w = 0; w < 7; w++) {
      sum += sums[w][hour]
      count += samples[w][hour]
    }
    return count > 0 ? sum / count : null
  })
  const known = hourly.flatMap((average, hour) => (average === null ? [] : [{ hour, average }]))
  const anyOrders = known.some((h) => h.average > 0)
  const busiest = anyOrders ? known.reduce((a, b) => (b.average > a.average ? b : a)) : null
  const quietest = anyOrders ? known.reduce((a, b) => (b.average < a.average ? b : a)) : null

  return { rows, peak, busiestHour: busiest?.hour ?? null, quietestHour: quietest?.hour ?? null }
}
