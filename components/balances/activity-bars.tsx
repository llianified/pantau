'use client'

import { motion } from 'motion/react'
import { SIZE_FILL, SIZES_DESC, SizeLegend } from '@/components/balances/size-legend'
import { AccordionItem, DetailLine, DetailNote, useAccordion } from '@/components/touch/accordion-item'
import { useIsPartner } from '@/components/viewer-context'
import { Panel } from '@/components/dashboard/panel'
import { secretText } from '@/components/motion/secret'
import { SYNC } from '@/components/orders/touch'
import { average, type BalanceSummary, formatPercent, share } from '@/lib/balance-summary'
import { type ActivityId, IDLE_ACTIVITIES, SMALL_SIZES } from '@/lib/balance-types'
import { formatIDR } from '@/lib/format'
import { cn } from '@/lib/utils'

/** A partner's amounts are shares of the grand total, not rupiah, so every amount shows masked. */
function useIDR() {
  const partner = useIsPartner()
  return (value: number) => (partner ? secretText() : formatIDR(value))
}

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
  const idr = useIDR()
  return (
    <span className={cn('flex-wrap gap-x-3 text-[11px] font-normal text-muted-foreground tabular-nums', className)}>
      <span>{row.users.toLocaleString('id-ID')} user</span>
      <span>rata-rata {idr(average(row))}</span>
      <span className={cn(idle && portion > 0 && 'text-danger')}>{formatPercent(portion)} dari total</span>
    </span>
  )
}

export function ActivityBars({ summary }: { summary: BalanceSummary }) {
  const max = Math.max(1, ...summary.activities.map((row) => row.total))
  const accordion = useAccordion<ActivityId>()
  const idr = useIDR()

  return (
    <Panel
      id="activity-title"
      title="Saldo per tingkat aktivitas"
      className="flex-1"
      action={<span className="text-[11px] text-muted-foreground">transaksi terakhir</span>}
    >
      <ul className="-mx-3 flex flex-col sm:-mx-4">
        {summary.activities.map((row, index) => {
          const idle = IDLE_ACTIVITIES.includes(row.id)
          const portion = share(row.total, summary.total)
          return (
            <AccordionItem
              key={row.id}
              open={accordion.openKey === row.id}
              onToggle={() => accordion.toggle(row.id)}
              className="border-b border-dashed border-border last:border-b-0"
              headerClassName="px-3 py-2 pointer-coarse:py-3 sm:px-4"
              header={
                <span className="flex flex-col gap-1.5 lg:gap-1">
                  <span className="flex items-baseline justify-between gap-3 text-xs @md:text-sm">
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className={cn('shrink-0 font-bold', idle && 'text-danger')}>{row.label}</span>
                      <span className="truncate text-[11px] text-muted-foreground">{row.range}</span>
                    </span>
                    <span className="flex shrink-0 items-baseline gap-3">
                      <RowStats row={row} idle={idle} portion={portion} className="hidden xl:flex" />
                      <span className="font-bold tabular-nums">{idr(row.total)}</span>
                    </span>
                  </span>

                  <span
                    aria-hidden="true"
                    className={cn('relative block h-4 bg-secondary lg:h-3', idle && 'outline outline-1 outline-danger/40')}
                  >
                    <motion.span
                      className="flex h-full origin-left transition-[width] duration-500 ease-out motion-reduce:transition-none"
                      style={{ width: `${(row.total / max) * 100}%` }}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={SYNC}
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
                    </motion.span>
                  </span>

                  <RowStats row={row} idle={idle} portion={portion} className="flex xl:hidden" />
                </span>
              }
            >
              {SIZES_DESC.map((size) => {
                const cell = row.sizes[size.id]
                const small = SMALL_SIZES.includes(size.id)
                return (
                  <DetailLine
                    key={size.id}
                    label={
                      <>
                        <span aria-hidden="true" className={cn('inline-block size-2.5 shrink-0', SIZE_FILL[size.id])} />
                        <span className={cn(small && 'text-warning')}>{size.label}</span>
                        <span className="text-[11px]">{cell.users.toLocaleString('id-ID')} user</span>
                      </>
                    }
                    value={
                      cell.users === 0 ? (
                        '—'
                      ) : (
                        <>
                          <span className="mr-2 text-[11px] text-muted-foreground">{formatPercent(share(cell.total, row.total))}</span>
                          {idr(cell.total)}
                        </>
                      )
                    }
                    tone={cell.users === 0 ? 'muted' : idle && small ? 'danger' : undefined}
                  />
                )
              })}
              <DetailLine label="total" value={idr(row.total)} strong />
              {idle && row.users > 0 && (
                <DetailNote>
                  {formatPercent(portion)} dari seluruh saldo diam di sini; yang {'< 5rb'} paling mungkin tidak pernah dipakai lagi.
                </DetailNote>
              )}
            </AccordionItem>
          )
        })}
      </ul>

      <SizeLegend className="mt-auto border-t border-dashed border-border pt-2" />

      <div className="sr-only">
        <table>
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
                <td>{idr(row.total)}</td>
                <td>{idr(average(row))}</td>
                <td>{formatPercent(share(row.total, summary.total))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
