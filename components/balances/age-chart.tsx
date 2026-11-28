'use client'

import { motion } from 'motion/react'
import { Panel } from '@/components/dashboard/panel'
import { type BalanceSummary, formatCompactIDR, formatPercent, share } from '@/lib/balance-summary'
import { AGE_WEEKS, IDLE_AFTER_DAYS } from '@/lib/balance-types'
import { formatIDR } from '@/lib/format'
import { cn } from '@/lib/utils'

const BAR_SPRING = { type: 'spring', stiffness: 140, damping: 24 } as const

// The first week bin whose every day is past the idle threshold.
const FIRST_IDLE_WEEK = Math.ceil((IDLE_AFTER_DAYS + 1) / 7)

function weekLabel(week: number) {
  return week === AGE_WEEKS ? `${week}+` : String(week)
}

export function AgeChart({ summary }: { summary: BalanceSummary }) {
  const { ages } = summary
  const max = Math.max(1, ...ages.map((bin) => bin.total))

  return (
    <Panel
      id="age-title"
      title="Umur saldo · minggu sejak transaksi"
      className="flex-1"
      action={
        <div className="flex gap-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 bg-foreground/70" />
            {'≥ 5rb'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="hatch size-2.5 text-warning" />
            {'< 5rb'}
          </span>
        </div>
      }
    >
      <p className="text-xs text-muted-foreground text-pretty tabular-nums">
        # {formatIDR(summary.idle.total)} ({formatPercent(share(summary.idle.total, summary.total))}) diam lebih dari{' '}
        {IDLE_AFTER_DAYS} hari. Area merah mulai minggu ke-{FIRST_IDLE_WEEK}.
      </p>

      <div aria-hidden="true" className="flex min-h-0 flex-1 flex-col gap-1">
        <div className="text-[11px] text-muted-foreground tabular-nums">{formatCompactIDR(max)}</div>
        <div className="relative flex min-h-28 flex-1 items-end gap-1 border-b border-l border-foreground pl-1">
          <span className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border" />
          <span className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border" />
          {ages.map((bin, i) => {
            const idle = bin.week >= FIRST_IDLE_WEEK
            const big = Math.max(0, bin.total - bin.small)
            return (
              <div
                key={bin.week}
                className={cn(
                  'relative flex h-full flex-1 flex-col justify-end',
                  idle && 'bg-danger/[0.07]',
                  bin.week === FIRST_IDLE_WEEK && 'border-l border-dashed border-danger/70',
                )}
                title={`minggu ${weekLabel(bin.week)}: ${formatIDR(bin.total)} · ${bin.users} user · < 5rb ${formatIDR(bin.small)}`}
              >
                {big > 0 && (
                  <motion.div
                    className={idle ? 'bg-danger/70' : 'bg-foreground/70'}
                    initial={{ height: 0 }}
                    animate={{ height: `${(big / max) * 100}%` }}
                    transition={{ ...BAR_SPRING, delay: 0.1 + i * 0.03 }}
                  />
                )}
                {bin.small > 0 && (
                  <motion.div
                    className="hatch text-warning"
                    initial={{ height: 0 }}
                    animate={{ height: `${(bin.small / max) * 100}%` }}
                    transition={{ ...BAR_SPRING, delay: 0.15 + i * 0.03 }}
                  />
                )}
              </div>
            )
          })}
        </div>
        <div className="flex gap-1 pl-1 text-center text-[11px] text-muted-foreground tabular-nums">
          {ages.map((bin) => (
            <span key={bin.week} className={cn('flex-1', bin.week >= FIRST_IDLE_WEEK && 'text-danger')}>
              {bin.week % 2 === 0 || bin.week === AGE_WEEKS ? weekLabel(bin.week) : ''}
            </span>
          ))}
        </div>
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>baru transaksi</span>
          <span className="text-danger">mengendap {'->'}</span>
        </div>
      </div>

      <table className="sr-only">
        <caption>Saldo user per minggu sejak transaksi terakhir</caption>
        <thead>
          <tr>
            <th scope="col">Minggu</th>
            <th scope="col">User</th>
            <th scope="col">Total saldo</th>
            <th scope="col">Saldo di bawah 5rb</th>
          </tr>
        </thead>
        <tbody>
          {ages.map((bin) => (
            <tr key={bin.week}>
              <th scope="row">{weekLabel(bin.week)}</th>
              <td>{bin.users}</td>
              <td>{formatIDR(bin.total)}</td>
              <td>{formatIDR(bin.small)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  )
}
