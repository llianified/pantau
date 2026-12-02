'use client'

import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { useId } from 'react'
import { Legend } from '@/components/dashboard/finance-panels'
import { Panel } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { ScrubCursor, ScrubReadout } from '@/components/touch/scrub-parts'
import { useScrub } from '@/components/touch/scrub'
import type { FinanceDay } from '@/lib/finance-types'
import { formatDay, formatIDR } from '@/lib/format'
import { cn } from '@/lib/utils'

// Critically damped so the tallest bar settles on the top gridline instead of overshooting it.
const BAR_SPRING = { type: 'spring', stiffness: 140, damping: 24 } as const

/** Each bar is the day's omzet: provider cost at the bottom, then what is left after bonus, then the bonus on top. */
function split(d: FinanceDay) {
  const margin = Math.max(0, d.revenue - d.cost)
  const bonus = Math.min(d.promo + d.correction, margin)
  return { cost: Math.max(0, d.cost), net: margin - bonus, bonus }
}

const netOf = (d: FinanceDay) => d.revenue - d.cost - d.promo - d.correction

export function FinanceDailyChart({ days, partner = false }: { days: FinanceDay[]; partner?: boolean }) {
  const reduceMotion = useReducedMotion()
  const uid = useId()
  const scrub = useScrub(days.length)
  const picked = scrub.index !== null ? days[scrub.index] : null
  const max = Math.max(1, ...days.map((d) => { const s = split(d); return s.cost + s.net + s.bonus }))
  // Today is still running, so it stays out of the averages.
  const closed = days.slice(0, -1)
  const avgNet = closed.length > 0 ? closed.reduce((sum, d) => sum + netOf(d), 0) / closed.length : 0
  const avgRevenue = closed.length > 0 ? closed.reduce((sum, d) => sum + d.revenue, 0) / closed.length : 0
  const labelEvery = days.length > 14 ? 5 : 1
  const lastIndex = days.length - 1

  return (
    <Panel id="fin-daily-title" title={`harian · ${days.length} hari · ping`} className="lg:col-span-3" bodyClassName="gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-xs text-muted-foreground tabular-nums">
          # rata-rata bersih{' '}
          <span className="font-bold text-foreground">
            <AnimatedNumber value={avgNet} />
            /hari
          </span>
          <span className="hidden sm:inline">
            {' · omzet '}
            <AnimatedNumber value={avgRevenue} />
            /hari
          </span>
        </p>
        <Legend
          items={[
            { label: 'modal', className: 'bg-foreground' },
            { label: 'bersih', className: 'hatch text-foreground' },
            { label: 'bonus', className: 'bg-danger' },
          ]}
        />
      </div>

      <div aria-hidden="true" className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3 text-[11px] text-muted-foreground tabular-nums">
          <AnimatedNumber value={max} />
          <ScrubReadout hint="ketuk atau geser bar untuk rincian">
            {picked && (
              <>
                <span className="font-bold text-foreground">{formatDay(picked.day, { day: 'numeric', month: 'short' })}</span>
                <span>omzet {formatIDR(picked.revenue)}</span>
                <span className="hidden sm:inline">modal {formatIDR(-picked.cost)}</span>
                <span className="hidden sm:inline text-danger">bonus {formatIDR(-(picked.promo + picked.correction))}</span>
                <span className="font-bold text-foreground">bersih {formatIDR(netOf(picked))}</span>
                <span className="hidden md:inline">
                  · {picked.orders} order · {picked.topupPaid} topup
                </span>
              </>
            )}
          </ScrubReadout>
        </div>
        <LayoutGroup id={`${uid}-scrub`}>
          <div
            {...scrub.bind}
            className="relative flex h-32 cursor-crosshair items-end gap-px border-b border-l border-foreground pl-1 select-none sm:h-40 sm:gap-1"
          >
            <span className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border" />
            <span className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border" />
            {days.map((d, i) => {
              const { cost, net, bonus } = split(d)
              const isToday = i === lastIndex
              const breathe = isToday && !reduceMotion
              const lit = scrub.index === null ? isToday : scrub.index === i
              const delay = 0.1 + i * (days.length > 14 ? 0.015 : 0.03)
              return (
                <motion.div
                  key={d.day}
                  className={cn(
                    'relative flex h-full flex-1 flex-col justify-end transition-[color,opacity] duration-150',
                    lit ? 'text-foreground' : 'text-muted-foreground/45',
                  )}
                  animate={breathe ? { opacity: [0.65, 1, 0.65] } : undefined}
                  transition={breathe ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } : undefined}
                >
                  {scrub.index === i && <ScrubCursor />}
                  {bonus > 0 && (
                    <motion.div
                      className={cn('bg-danger transition-opacity duration-150', !lit && 'opacity-50')}
                      initial={{ height: 0 }}
                      animate={{ height: `${(bonus / max) * 100}%` }}
                      transition={{ ...BAR_SPRING, delay: delay + 0.1 }}
                    />
                  )}
                  {net > 0 && (
                    <motion.div
                      className="hatch border border-b-0 border-current"
                      initial={{ height: 0 }}
                      animate={{ height: `${(net / max) * 100}%` }}
                      transition={{ ...BAR_SPRING, delay: delay + 0.05 }}
                    />
                  )}
                  {cost > 0 && (
                    <motion.div
                      className="bg-current"
                      initial={{ height: 0 }}
                      animate={{ height: `${(cost / max) * 100}%` }}
                      transition={{ ...BAR_SPRING, delay }}
                    />
                  )}
                </motion.div>
              )
            })}
          </div>
        </LayoutGroup>
        <div className="flex gap-px pl-1 text-center text-[11px] text-muted-foreground tabular-nums sm:gap-1">
          {days.map((d, i) => (
            <span
              key={d.day}
              className={cn(
                'flex-1 overflow-visible whitespace-nowrap',
                (scrub.index === null ? i === lastIndex : scrub.index === i) && 'font-bold text-foreground',
              )}
            >
              {(lastIndex - i) % labelEvery === 0 ? d.day.slice(8) : ''}
            </span>
          ))}
        </div>
      </div>

      <div className="sr-only">
        <table>
          <caption>Keuangan harian Ping</caption>
          <thead>
            <tr>
              <th scope="col">Tanggal</th>
              <th scope="col">Omzet</th>
              <th scope="col">Modal</th>
              <th scope="col">Bonus</th>
              <th scope="col">Bersih</th>
              <th scope="col">Order</th>
              <th scope="col">Topup dibayar</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.day}>
                <th scope="row">{formatDay(d.day)}</th>
                <td>{formatIDR(d.revenue)}</td>
                <td>{formatIDR(-d.cost)}</td>
                <td>{formatIDR(-(d.promo + d.correction))}</td>
                <td>{formatIDR(netOf(d))}</td>
                <td>{d.orders}</td>
                <td>{`${d.topupPaid} · ${partner ? 'nominal disembunyikan' : formatIDR(d.topupAmount)}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
