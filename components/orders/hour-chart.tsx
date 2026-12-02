'use client'

import { useState } from 'react'
import { hourInJakarta, paceChange, peakHour } from '@/lib/order-hours'
import type { HourBucket, OrderPace } from '@/lib/order-types'
import { cn } from '@/lib/utils'

function clock(hour: number) {
  return `${String(hour).padStart(2, '0')}.00`
}

function count(value: number) {
  return value.toLocaleString('id-ID')
}

function PaceLine({ pace, peak }: { pace: OrderPace; peak: HourBucket | null }) {
  const change = paceChange(pace)
  return (
    <>
      <span>
        <span className="font-bold text-foreground">{count(pace.today)}</span> order s.d. jam ini
      </span>
      <span>
        kemarin {count(pace.yesterday)}
        {change !== null && (
          <span className={cn('ml-1 font-bold', change >= 0 ? 'text-success' : 'text-danger')}>
            <span aria-hidden="true">{change >= 0 ? '▲' : '▼'}</span>
            <span className="sr-only">{change >= 0 ? 'naik ' : 'turun '}</span>
            {Math.abs(change)}%
          </span>
        )}
      </span>
      {peak && <span className="truncate">puncak {clock(peak.hour)}</span>}
    </>
  )
}

function HourLine({ hour }: { hour: HourBucket }) {
  return (
    <>
      <span className="font-bold text-foreground">{clock(hour.hour)}</span>
      <span>{count(hour.orders)} order</span>
      <span className="text-success">{count(hour.done)} selesai</span>
      {hour.failed > 0 && <span className="text-danger">{count(hour.failed)} gagal</span>}
      <span className="truncate">kemarin {count(hour.yesterday)}</span>
    </>
  )
}

/**
 * Today's orders per hour in WIB, stacked by how they ended, with yesterday's count for the same hour as a dashed tick.
 * Pointing at an hour swaps the pace line for that hour's numbers.
 */
export function HourChart({ hours, pace, now }: { hours: HourBucket[]; pace: OrderPace; now: string }) {
  const [focused, setFocused] = useState<number | null>(null)
  const currentHour = hourInJakarta(now)
  const peak = peakHour(hours)
  const max = Math.max(1, ...hours.map((h) => Math.max(h.orders, h.yesterday)))
  const shown = focused === null ? null : hours[focused]

  return (
    <div className="flex h-full flex-col justify-between gap-1 px-2.5 py-2">
      <p className="flex min-w-0 items-baseline gap-x-3 overflow-hidden text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
        {shown ? <HourLine hour={shown} /> : <PaceLine pace={pace} peak={peak} />}
      </p>

      <div className="flex flex-col gap-1">
        <ol
          aria-label="Order per jam hari ini, WIB"
          className="grid h-8 grid-cols-24 gap-px"
          onPointerLeave={() => setFocused(null)}
        >
          {hours.map((h) => {
            const future = h.hour > currentHour
            const active = Math.max(0, h.orders - h.done - h.failed)
            return (
              <li
                key={h.hour}
                className={cn(
                  'relative flex flex-col justify-end',
                  focused === h.hour ? 'bg-foreground/15' : h.hour === currentHour && 'bg-foreground/5',
                  future && 'hatch text-border/40',
                )}
                onPointerEnter={() => setFocused(h.hour)}
                onClick={() => setFocused((current) => (current === h.hour ? null : h.hour))}
              >
                <span className="sr-only">
                  {`${clock(h.hour)}: ${h.orders} order, ${h.done} selesai, ${h.failed} gagal atau batal, kemarin ${h.yesterday}`}
                </span>
                {h.orders > 0 && (
                  <span
                    aria-hidden="true"
                    className="flex min-h-0.5 flex-col transition-[height] duration-700 ease-out motion-reduce:transition-none"
                    style={{ height: `${(h.orders / max) * 100}%` }}
                  >
                    <span className="bg-info" style={{ flex: `${active} 0 0` }} />
                    <span className="bg-danger" style={{ flex: `${h.failed} 0 0` }} />
                    <span className="bg-success" style={{ flex: `${h.done} 0 0` }} />
                  </span>
                )}
                {h.yesterday > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 border-t border-dashed border-muted-foreground"
                    style={{ bottom: `${(h.yesterday / max) * 100}%` }}
                  />
                )}
              </li>
            )
          })}
        </ol>

        <div aria-hidden="true" className="grid grid-cols-24 gap-px text-[10px] leading-none text-muted-foreground tabular-nums">
          {hours.map((h) => (
            <span key={h.hour} className={cn('overflow-visible whitespace-nowrap', h.hour === currentHour && 'font-bold text-foreground')}>
              {h.hour % 6 === 0 ? String(h.hour).padStart(2, '0') : h.hour === currentHour ? '▴' : ''}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
