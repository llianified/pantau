import { config } from '@/lib/config'
import type { HourBucket, OrderPace } from '@/lib/order-types'

/** One project's orders for one hour of the day (WIB), today and yesterday, before the projects are merged. */
export type HourRow = {
  hour: number
  orders: number
  done: number
  failed: number
  yesterday: number
  /** Yesterday's orders in this hour that were created before the current time of day. */
  yesterdaySoFar: number
}

const hourFormat = new Intl.DateTimeFormat('en-GB', { timeZone: config.timeZone, hour: '2-digit', hourCycle: 'h23' })

/** The hour of the day, 0 to 23, in WIB. */
export function hourInJakarta(at: Date | string | number) {
  return Number(hourFormat.format(new Date(at))) % 24
}

/** Spreads the projects' rows over all 24 hours and totals today's pace against yesterday's at the same time. */
export function mergeHours(rows: HourRow[]): { hours: HourBucket[]; pace: OrderPace } {
  const hours: HourBucket[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    orders: 0,
    done: 0,
    failed: 0,
    yesterday: 0,
  }))
  const pace: OrderPace = { today: 0, yesterday: 0 }

  for (const row of rows) {
    const bucket = hours[row.hour]
    if (!bucket) continue
    bucket.orders += row.orders
    bucket.done += row.done
    bucket.failed += row.failed
    bucket.yesterday += row.yesterday
    pace.today += row.orders
    pace.yesterday += row.yesterdaySoFar
  }
  return { hours, pace }
}

/** Today's busiest hour, the earliest one on a tie; null before the first order. */
export function peakHour(hours: HourBucket[]): HourBucket | null {
  return hours.reduce<HourBucket | null>((peak, h) => (h.orders > (peak?.orders ?? 0) ? h : peak), null)
}

/** Today's pace against yesterday's in whole percent; null when yesterday had nothing by this time. */
export function paceChange(pace: OrderPace): number | null {
  return pace.yesterday > 0 ? Math.round((pace.today / pace.yesterday - 1) * 100) : null
}
