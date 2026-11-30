'use client'

import { motion } from 'motion/react'
import { SIZE_FILL, SIZES_DESC, SizeLegend } from '@/components/balances/size-legend'
import { Panel } from '@/components/dashboard/panel'
import { average, type BalanceSummary, formatPercent, share } from '@/lib/balance-summary'
import { IDLE_ACTIVITIES } from '@/lib/balance-types'
import { formatIDR } from '@/lib/format'
import { cn } from '@/lib/utils'

const EASE = [0.16, 1, 0.3, 1] as const

function RowStats({
  row,
  idle,
  portion,
  className,
}: {
  row: BalanceSummary['activities'][number]
  idle: boolean
  portion: number
  className?: string
}) {
  return (
    <span className={cn('flex-wrap gap-x-3 text-[11px] font-normal text-muted-foreground tabular-nums', className)}>
      <span>{row.users.toLocaleString('id-ID')} user</span>
      <span>rata-rata {formatIDR(average(row))}</span>
      <span className={cn(idle && portion > 0 && 'text-danger')}>{formatPercent(portion)} dari total</span>
    </span>
  )
}

export function ActivityBars({ summary }: { summary: BalanceSummary }) {
  const max = Math.max(1, ...summary.activities.map((row) => row.total))

  return (
    <Panel
      id="activity-title"
      title="Saldo per tingkat aktivitas"
      className="flex-1"
      action={<span className="text-[11px] text-muted-foreground">transaksi terakhir</span>}
    >
      <ul className="flex flex-col gap-3 lg:gap-2.5">
        {summary.activities.map((row, index) => {
          const idle = IDLE_ACTIVITIES.includes(row.id)
          const portion = share(row.total, summary.total)
          return (
            <li key={row.id} className="flex flex-col gap-1.5 lg:gap-1">
              <div className="flex items-baseline justify-between gap-3 text-xs @md:text-sm">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className={cn('shrink-0 font-bold', idle && 'text-danger')}>{row.label}</span>
                  <span className="truncate text-[11px] text-muted-foreground">{row.range}</span>
                </span>
                <span className="flex shrink-0 items-baseline gap-3">
                  <RowStats row={row} idle={idle} portion={portion} className="hidden lg:flex" />
                  <span className="font-bold tabular-nums">{formatIDR(row.total)}</span>
                </span>
              </div>

              <div
                aria-hidden="true"
                className={cn('relative h-4 bg-secondary lg:h-3', idle && 'outline outline-1 outline-danger/40')}
              >
                <motion.div
                  className="flex h-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${(row.total / max) * 100}%` }}
                  transition={{ duration: 0.8, delay: 0.1 + index * 0.06, ease: EASE }}
                >
                  {SIZES_DESC.map((size) => {
                    const part = row.sizes[size.id].total
                    if (part <= 0) return null
                    return (
                      <span
                        key={size.id}
                        className={cn('h-full border-r border-background last:border-r-0', SIZE_FILL[size.id])}
                        style={{ width: `${share(part, row.total) * 100}%` }}
                      />
                    )
                  })}
                </motion.div>
              </div>

              <RowStats row={row} idle={idle} portion={portion} className="flex lg:hidden" />
            </li>
          )
        })}
      </ul>

      <SizeLegend className="mt-auto border-t border-dashed border-border pt-2" />

      <table className="sr-only">
        <caption>Saldo user per tingkat aktivitas</caption>
        <thead>
          <tr>
            <th scope="col">Aktivitas</th>
            <th scope="col">User</th>
            <th scope="col">Total saldo</th>
            <th scope="col">Rata-rata</th>
            <th scope="col">Komposisi</th>
          </tr>
        </thead>
        <tbody>
          {summary.activities.map((row) => (
            <tr key={row.id}>
              <th scope="row">
                {row.label} ({row.range})
              </th>
              <td>{row.users}</td>
              <td>{formatIDR(row.total)}</td>
              <td>{formatIDR(average(row))}</td>
              <td>{formatPercent(share(row.total, summary.total))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  )
}
