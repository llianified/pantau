'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { Panel } from '@/components/dashboard/panel'
import { type BusyCell, type BusyLevel, buildBusyGrid, dayInJakarta, WEEKDAYS, weekdayIndex } from '@/lib/busy-hours-calc'
import type { BusyHours } from '@/lib/busy-hours-types'
import { cn } from '@/lib/utils'

// Weeks of history barely move from one minute to the next.
const REFRESH_MS = 5 * 60_000

const LEVEL_CLASS: Record<BusyLevel, string> = {
  0: 'bg-foreground/5',
  1: 'bg-foreground/20',
  2: 'bg-foreground/40',
  3: 'bg-foreground/65',
  4: 'bg-foreground',
}

async function fetchBusyHours(url: string): Promise<BusyHours> {
  const res = await fetch(url, { cache: 'no-store' })
  if (res.status === 401) {
    window.location.href = '/login'
    throw new Error('Sesi habis')
  }
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Gagal memuat data')
  return body as BusyHours
}

function clock(hour: number) {
  return `${String(hour).padStart(2, '0')}.00`
}

function perHour(average: number) {
  return average.toLocaleString('id-ID', { maximumFractionDigits: average < 10 ? 1 : 0 })
}

function windowLabel(days: number) {
  return days >= 14 ? `rata-rata ${Math.round(days / 7)} minggu` : `${days} hari terakhir`
}

function Readout({ focused, peak, quietestHour }: { focused: BusyCell | null; peak: BusyCell | null; quietestHour: number | null }) {
  if (focused) {
    return (
      <>
        <span className="font-bold text-foreground">
          {WEEKDAYS[focused.weekday]} {clock(focused.hour)}
        </span>
        <span>± {perHour(focused.average)} order/jam</span>
        <span className="truncate">dari {focused.samples} hari</span>
      </>
    )
  }
  if (!peak) return <span>belum ada order di rentang ini</span>
  return (
    <>
      <span>
        puncak{' '}
        <span className="font-bold text-foreground">
          {WEEKDAYS[peak.weekday]} {clock(peak.hour)}
        </span>
      </span>
      <span>± {perHour(peak.average)} order/jam</span>
      {quietestHour !== null && <span className="truncate">tersepi {clock(quietestHour)}</span>}
    </>
  )
}

/**
 * When orders usually come in: weekdays down the side, hours of the day in WIB across, each cell shaded by the average
 * orders in that hour, Ping and Nokosly together. Pointing at a cell swaps the summary line for its numbers.
 */
export function BusyHoursCard({ endpoint }: { endpoint: string }) {
  const { data, error } = useSWR(endpoint, fetchBusyHours, { refreshInterval: REFRESH_MS, keepPreviousData: true })
  const [focused, setFocused] = useState<BusyCell | null>(null)
  const grid = useMemo(() => (data ? buildBusyGrid(data.days, data.generatedAt) : null), [data])
  const todayWeekday = data ? weekdayIndex(dayInJakarta(data.generatedAt)) : null
  const sourceErrors = data ? Object.values(data.errors) : []

  return (
    <Panel
      id="busy-hours-title"
      title={`Jam ramai${data ? ` · ${windowLabel(data.days.length)}` : ''}`}
      // Under the margin chart on a phone, beside it in the hub's grid row on a wide screen.
      className="shrink-0 lg:w-2/5 xl:w-[30rem]"
      bodyClassName="gap-2"
      action={
        <div aria-hidden="true" className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          sepi
          {([0, 1, 2, 3, 4] as const).map((level) => (
            <span key={level} className={cn('size-2.5', LEVEL_CLASS[level])} />
          ))}
          ramai
        </div>
      }
    >
      {error && !data && (
        <p role="alert" className="text-xs text-danger">
          {error.message}
        </p>
      )}
      {sourceErrors.length > 0 && <p className="text-[11px] text-danger">{sourceErrors.join(' · ')}</p>}

      {!grid ? (
        !error && (
          <p className="text-xs text-muted-foreground">
            <span aria-hidden="true">{'> '}</span>memuat pola jam
            <span aria-hidden="true" className="terminal-cursor ml-1" />
          </p>
        )
      ) : (
        <>
          <p
            aria-live="polite"
            className="flex min-w-0 items-baseline gap-x-3 overflow-hidden text-[11px] whitespace-nowrap text-muted-foreground tabular-nums"
          >
            <Readout focused={focused} peak={grid.peak} quietestHour={grid.quietestHour} />
          </p>

          <table className="w-full table-fixed border-separate border-spacing-px" onPointerLeave={() => setFocused(null)}>
            <caption className="sr-only">
              Rata-rata order per jam (WIB) untuk tiap hari dalam seminggu, Ping dan Nokosly digabung
            </caption>
            <thead>
              <tr>
                <th scope="col" className="w-7">
                  <span className="sr-only">Hari</span>
                </th>
                {grid.rows[0].map(({ hour }) => (
                  <th
                    key={hour}
                    scope="col"
                    className="overflow-visible p-0 text-left text-[10px] leading-none font-normal whitespace-nowrap text-muted-foreground tabular-nums"
                  >
                    <span aria-hidden="true">{hour % 6 === 0 ? String(hour).padStart(2, '0') : ''}</span>
                    <span className="sr-only">{clock(hour)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.rows.map((row, weekday) => (
                <tr key={WEEKDAYS[weekday]}>
                  <th
                    scope="row"
                    className={cn(
                      'p-0 pr-1 text-left text-[11px] font-normal text-muted-foreground',
                      weekday === todayWeekday && 'font-bold text-foreground',
                    )}
                  >
                    {WEEKDAYS[weekday]}
                  </th>
                  {row.map((cell) => {
                    const isFocused = focused?.weekday === cell.weekday && focused.hour === cell.hour
                    return (
                      <td
                        key={cell.hour}
                        className="h-4 p-0 sm:h-5 xl:h-6"
                        onPointerEnter={() => setFocused(cell)}
                        onClick={() => setFocused(isFocused ? null : cell)}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            'block size-full transition-colors duration-500 motion-reduce:transition-none',
                            LEVEL_CLASS[cell.level],
                            isFocused && 'ring-2 ring-info ring-inset',
                          )}
                        />
                        <span className="sr-only">{`${perHour(cell.average)} order`}</span>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Panel>
  )
}
