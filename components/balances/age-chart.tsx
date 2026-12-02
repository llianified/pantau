'use client'

import { LayoutGroup, motion } from 'motion/react'
import { useId } from 'react'
import { Panel } from '@/components/dashboard/panel'
import { secretText } from '@/components/motion/secret'
import { useScrub } from '@/components/touch/scrub'
import { ScrubCursor, ScrubReadout } from '@/components/touch/scrub-parts'
import { useIsPartner } from '@/components/viewer-context'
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
  const uid = useId()
  const scrub = useScrub(ages.length)
  const picked = scrub.index !== null ? ages[scrub.index] : null
  // A partner's amounts are shares of the grand total, not rupiah, so every amount shows masked.
  const partner = useIsPartner()
  const idr = (value: number) => (partner ? secretText() : formatIDR(value))
  const compact = (value: number) => (partner ? secretText('count') : formatCompactIDR(value))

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
        # {idr(summary.idle.total)} ({formatPercent(share(summary.idle.total, summary.total))}) diam lebih dari{' '}
        {IDLE_AFTER_DAYS} hari. Area merah mulai minggu ke-{FIRST_IDLE_WEEK}.
      </p>

      <div aria-hidden="true" className="flex min-h-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3 text-[11px] text-muted-foreground tabular-nums">
          <span>{compact(max)}</span>
          <ScrubReadout hint="ketuk atau geser bar untuk rincian">
            {picked && (
              <>
                <span className={cn('font-bold', picked.week >= FIRST_IDLE_WEEK ? 'text-danger' : 'text-foreground')}>
                  minggu {weekLabel(picked.week)}
                </span>
                <span className="text-foreground">{idr(picked.total)}</span>
                <span>{picked.users.toLocaleString('id-ID')} user</span>
                <span className="text-warning">{'< 5rb '}{compact(picked.small)}</span>
              </>
            )}
          </ScrubReadout>
        </div>
        <LayoutGroup id={`${uid}-scrub`}>
        <div
          {...scrub.bind}
          className="relative flex min-h-28 flex-1 cursor-crosshair items-end gap-1 border-b border-l border-foreground pl-1 select-none"
        >
          <span className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border" />
          <span className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border" />
          {ages.map((bin, i) => {
            const idle = bin.week >= FIRST_IDLE_WEEK
            const big = Math.max(0, bin.total - bin.small)
            const dim = scrub.index !== null && scrub.index !== i
            return (
              <div
                key={bin.week}
                className={cn(
                  'relative flex h-full flex-1 flex-col justify-end transition-opacity duration-150',
                  dim && 'opacity-40',
                  idle && 'bg-danger/[0.07]',
                  bin.week === FIRST_IDLE_WEEK && 'border-l border-dashed border-danger/70',
                )}
              >
                {scrub.index === i && <ScrubCursor />}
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
        </LayoutGroup>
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

      <div className="sr-only">
        <table>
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
                <td>{idr(bin.total)}</td>
                <td>{idr(bin.small)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
