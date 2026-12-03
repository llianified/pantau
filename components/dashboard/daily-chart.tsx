'use client'

import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { useId } from 'react'
import { Panel, Swatch } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { BAR_SEGMENT, BAR_STACK } from '@/components/motion/bar-stack'
import { SYNC } from '@/components/orders/touch'
import { ScrubCursor, ScrubReadout } from '@/components/touch/scrub-parts'
import { useScrub } from '@/components/touch/scrub'
import { formatDay, formatIDR } from '@/lib/format'
import type { Stats } from '@/lib/types'
import { cn } from '@/lib/utils'

export function DailyChart({ stats }: { stats: Stats }) {
  const { daily, total, today } = stats
  const reduceMotion = useReducedMotion()
  const max = Math.max(1, ...daily.map((d) => Math.max(0, d.ping) + Math.max(0, d.nokosly)))
  const uid = useId()
  const scrub = useScrub(daily.length)
  const picked = scrub.index !== null ? daily[scrub.index] : null

  return (
    <Panel
      id="daily-title"
      title={`Margin harian · ${daily.length} hari`}
      className="flex-1"
      action={
        <div className="flex gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Swatch source="ping" />
            ping
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Swatch source="nokosly" />
            nokosly
          </span>
        </div>
      }
    >
      <p className="text-xs text-muted-foreground tabular-nums">
        # rata-rata bersih 7 hari:{' '}
        <span className="font-bold text-foreground">
          <AnimatedNumber value={total.avgNetPerDay} />
          /hari
        </span>
      </p>

      <div aria-hidden="true" className="flex min-h-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3 text-[11px] text-muted-foreground tabular-nums">
          <AnimatedNumber value={max} />
          <ScrubReadout hint="ketuk atau geser bar untuk rincian">
            {picked && (
              <>
                <span className="font-bold text-foreground">{formatDay(picked.day, { day: 'numeric', month: 'short' })}</span>
                <span className="inline-flex items-center gap-1">
                  <Swatch source="ping" className="size-2" />
                  {formatIDR(picked.ping)}
                  <span className="hidden sm:inline">· {picked.pingOrders} order</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Swatch source="nokosly" className="size-2" />
                  {formatIDR(picked.nokosly)}
                  <span className="hidden sm:inline">· {picked.nokoslyOrders} order</span>
                </span>
              </>
            )}
          </ScrubReadout>
        </div>
        <LayoutGroup id={`${uid}-scrub`}>
        <div
          {...scrub.bind}
          className="relative flex min-h-24 flex-1 cursor-crosshair items-end gap-1 border-b border-l border-foreground pl-1 select-none"
        >
          <span className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border" />
          <span className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border" />
          {daily.map((d, i) => {
            const ping = Math.max(0, d.ping)
            const noko = Math.max(0, d.nokosly)
            const isToday = d.day === today
            const breathe = isToday && !reduceMotion
            const lit = scrub.index === null ? isToday : scrub.index === i
            return (
              <motion.div
                key={d.day}
                className={cn(
                  'relative flex h-full flex-1 flex-col justify-end',
                  'transition-colors duration-150',
                  lit ? 'text-foreground' : 'text-muted-foreground/45',
                )}
                animate={breathe ? { opacity: [0.65, 1, 0.65] } : undefined}
                transition={breathe ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } : undefined}
              >
                {scrub.index === i && <ScrubCursor />}
                <motion.div
                  className={BAR_STACK}
                  initial={reduceMotion ? false : { scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={SYNC}
                >
                  {noko > 0 && (
                    <div
                      className={cn('hatch border border-b-0 border-current', BAR_SEGMENT)}
                      style={{ height: `${(noko / max) * 100}%` }}
                    />
                  )}
                  {ping > 0 && (
                    <div className={cn('bg-current', BAR_SEGMENT)} style={{ height: `${(ping / max) * 100}%` }} />
                  )}
                </motion.div>
              </motion.div>
            )
          })}
        </div>
        </LayoutGroup>
        <div className="flex gap-1 pl-1 text-center text-[11px] text-muted-foreground tabular-nums">
          {daily.map((d, i) => (
            <span
              key={d.day}
              className={cn(
                'flex-1',
                (scrub.index === null ? d.day === today : scrub.index === i) && 'font-bold text-foreground',
              )}
            >
              {(daily.length - 1 - i) % 2 === 0 ? d.day.slice(8) : ''}
            </span>
          ))}
        </div>
      </div>

      <div className="sr-only">
        <table>
          <caption>Margin harian Ping dan Nokosly</caption>
          <thead>
            <tr>
              <th scope="col">Tanggal</th>
              <th scope="col">Ping</th>
              <th scope="col">Nokosly</th>
              <th scope="col">Bonus</th>
              <th scope="col">Topup</th>
            </tr>
          </thead>
          <tbody>
            {daily.map((d) => (
              <tr key={d.day}>
                <th scope="row">{formatDay(d.day)}</th>
                <td>{formatIDR(d.ping)}</td>
                <td>{formatIDR(d.nokosly)}</td>
                <td>{formatIDR(-(d.pingBonus + d.nokoslyBonus))}</td>
                <td>{formatIDR(d.pingTopup + d.nokoslyTopup, { sign: true })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
