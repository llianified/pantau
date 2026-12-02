import { describe, expect, it } from 'vitest'
import { busyHoursForViewer } from '@/lib/busy-hours'
import { buildBusyGrid, weekdayIndex } from '@/lib/busy-hours-calc'
import type { BusyDay } from '@/lib/busy-hours-types'
import { addDays } from '@/lib/format'
import { createMockBusyHours } from '@/lib/mock-busy-hours'
import { PARTNER_HISTORY_DAYS } from '@/lib/partner-access'

function day(date: string, fill: (hour: number) => number = () => 0): BusyDay {
  return { day: date, hours: Array.from({ length: 24 }, (_, hour) => fill(hour)) }
}

describe('weekdayIndex', () => {
  it('starts the week on Monday', () => {
    expect(weekdayIndex('2026-11-30')).toBe(0) // Monday
    expect(weekdayIndex('2026-12-06')).toBe(6) // Sunday
  })
})

describe('buildBusyGrid', () => {
  // Wednesday 2 Dec 2026, 10.30 WIB.
  const now = '2026-12-02T03:30:00Z'

  it('averages each weekday and hour over its days and finds the peak', () => {
    const days = [day('2026-11-18', (h) => (h === 20 ? 30 : 2)), day('2026-11-25', (h) => (h === 20 ? 10 : 2))]
    const grid = buildBusyGrid(days, now)
    const wednesday = grid.rows[2]
    expect(wednesday[20].average).toBe(20)
    expect(wednesday[20].samples).toBe(2)
    expect(wednesday[20].level).toBe(4)
    expect(grid.peak).toMatchObject({ weekday: 2, hour: 20 })
    expect(grid.busiestHour).toBe(20)
  })

  it('counts today only for the hours already over', () => {
    const days = [day('2026-11-25', () => 4), day('2026-12-02', () => 100)]
    const grid = buildBusyGrid(days, now)
    expect(grid.rows[2][9]).toMatchObject({ average: 52, samples: 2 })
    expect(grid.rows[2][10]).toMatchObject({ average: 4, samples: 1 })
    expect(grid.rows[2][23]).toMatchObject({ average: 4, samples: 1 })
  })

  it('has no peak without orders', () => {
    const grid = buildBusyGrid([day('2026-11-25')], now)
    expect(grid.peak).toBeNull()
    expect(grid.busiestHour).toBeNull()
    expect(grid.rows.flat().every((cell) => cell.level === 0)).toBe(true)
  })
})

describe('busyHoursForViewer', () => {
  const data = createMockBusyHours(new Date('2026-12-02T03:30:00Z'))

  it('gives the owner every day', () => {
    expect(busyHoursForViewer(data, 'owner').days).toHaveLength(data.days.length)
  })

  it('gives a partner only the last PARTNER_HISTORY_DAYS', () => {
    const days = busyHoursForViewer(data, 'partner').days
    expect(days).toHaveLength(PARTNER_HISTORY_DAYS)
    expect(days.at(-1)?.day).toBe('2026-12-02')
    expect(days[0].day).toBe(addDays('2026-12-02', -(PARTNER_HISTORY_DAYS - 1)))
  })
})
