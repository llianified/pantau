'use client'

import { motion, useReducedMotion } from 'motion/react'
import { Panel, Swatch } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { formatDay, formatIDR } from '@/lib/format'
import type { Stats } from '@/lib/types'
import { cn } from '@/lib/utils'

// Critically damped so the tallest bar settles on the top gridline instead of overshooting it.
const BAR_SPRING = { type: 'spring', stiffness: 140, damping: 24 } as const

export function DailyChart({ stats, partner = false }: { stats: Stats; partner?: boolean }) {
  const { daily, total, today } = stats
  const reduceMotion = useReducedMotion()
  const max = Math.max(1, ...daily.map((d) => Math.max(0, d.ping) + Math.max(0, d.nokosly)))

  return (
    <Panel
      id="daily-title"
      title="Margin harian · 14 hari"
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
      {!partner && (
        <p className="text-xs text-muted-foreground tabular-nums">
          # rata-rata bersih 7 hari:{' '}
          <span className="font-bold text-foreground">
            <AnimatedNumber value={total.avgNetPerDay} />
            /hari
          </span>
        </p>
      )}

      <div aria-hidden="true" className="flex min-h-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between text-[11px] text-muted-foreground tabular-nums">
          <AnimatedNumber value={max} />
        </div>
        <div className="relative flex min-h-24 flex-1 items-end gap-1 border-b border-l border-foreground pl-1">
          <span className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border" />
          <span className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border" />
          {daily.map((d, i) => {
            const ping = Math.max(0, d.ping)
            const noko = Math.max(0, d.nokosly)
            const isToday = d.day === today
            const breathe = isToday && !reduceMotion
            return (
              <motion.div
                key={d.day}
                className={cn(
                  'relative flex h-full flex-1 flex-col justify-end',
                  isToday ? 'text-foreground' : 'text-muted-foreground/45',
                )}
                animate={breathe ? { opacity: [0.65, 1, 0.65] } : undefined}
                transition={breathe ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } : undefined}
                title={`${formatDay(d.day)}: Ping ${formatIDR(d.ping)} (${d.pingOrders} order) · Nokosly ${formatIDR(d.nokosly)} (${d.nokoslyOrders} order) · bonus ${formatIDR(-(d.pingBonus + d.nokoslyBonus))}`}
              >
                {noko > 0 && (
                  <motion.div
                    className="hatch border border-b-0 border-current"
                    initial={{ height: 0 }}
                    animate={{ height: `${(noko / max) * 100}%` }}
                    transition={{ ...BAR_SPRING, delay: 0.15 + i * 0.03 }}
                  />
                )}
                {ping > 0 && (
                  <motion.div
                    className="bg-current"
                    initial={{ height: 0 }}
                    animate={{ height: `${(ping / max) * 100}%` }}
                    transition={{ ...BAR_SPRING, delay: 0.1 + i * 0.03 }}
                  />
                )}
              </motion.div>
            )
          })}
        </div>
        <div className="flex gap-1 pl-1 text-center text-[11px] text-muted-foreground tabular-nums">
          {daily.map((d, i) => (
            <span key={d.day} className={cn('flex-1', d.day === today && 'font-bold text-foreground')}>
              {(daily.length - 1 - i) % 2 === 0 ? d.day.slice(8) : ''}
            </span>
          ))}
        </div>
      </div>

      <table className="sr-only">
        <caption>Margin harian Ping dan Nokosly</caption>
        <thead>
          <tr>
            <th scope="col">Tanggal</th>
            <th scope="col">Ping</th>
            <th scope="col">Nokosly</th>
            <th scope="col">Bonus</th>
          </tr>
        </thead>
        <tbody>
          {daily.map((d) => (
            <tr key={d.day}>
              <th scope="row">{formatDay(d.day)}</th>
              <td>{formatIDR(d.ping)}</td>
              <td>{formatIDR(d.nokosly)}</td>
              <td>{formatIDR(-(d.pingBonus + d.nokoslyBonus))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  )
}
