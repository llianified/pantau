import { dayInJakarta, weekdayIndex } from '@/lib/busy-hours-calc'
import { BUSY_HOURS_DAYS, type BusyHours } from '@/lib/busy-hours-types'
import { addDays } from '@/lib/format'
import { hourInJakarta } from '@/lib/order-hours'

// A night trough, a lunch bump and an evening peak, orders per hour on an ordinary weekday.
const DAY_SHAPE = [6, 4, 2, 1, 1, 2, 4, 8, 12, 15, 17, 19, 22, 20, 17, 16, 18, 21, 26, 32, 36, 34, 24, 12]

/** Four believable weeks: busier Friday to Sunday evenings, some day-to-day noise, today filled up to this hour. */
export function createMockBusyHours(now = new Date()): BusyHours {
  const today = dayInJakarta(now)
  const currentHour = hourInJakarta(now)
  const days = Array.from({ length: BUSY_HOURS_DAYS }, (_, i) => {
    const day = addDays(today, i - (BUSY_HOURS_DAYS - 1))
    const weekday = weekdayIndex(day)
    const weekend = weekday >= 4 ? 1.25 : 1
    const hours = DAY_SHAPE.map((base, hour) => {
      if (day === today && hour > currentHour) return 0
      const evening = weekday >= 4 && hour >= 19 ? 1.2 : 1
      const noise = 0.85 + 0.3 * Math.abs(Math.sin(i * 12.9898 + hour * 78.233))
      return Math.round(base * weekend * evening * noise)
    })
    return { day, hours }
  })
  return { generatedAt: now.toISOString(), days, errors: {} }
}
