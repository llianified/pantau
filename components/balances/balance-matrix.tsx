'use client'

import { LayoutGroup, motion } from 'motion/react'
import { useId, useState } from 'react'
import { Panel } from '@/components/dashboard/panel'
import { secretText } from '@/components/motion/secret'
import { haptic, SNAP_SPRING } from '@/components/orders/touch'
import { ScrubReadout } from '@/components/touch/scrub-parts'
import { useIsPartner } from '@/components/viewer-context'
import { type BalanceSummary, formatCompactIDR, formatPercent, share } from '@/lib/balance-summary'
import { type ActivityId, IDLE_ACTIVITIES, SIZE_BUCKETS, type SizeId, SMALL_SIZES } from '@/lib/balance-types'
import { formatIDR } from '@/lib/format'
import { cn } from '@/lib/utils'

// Heat stays faint enough that foreground text keeps its contrast on the darkest cell.
const MAX_HEAT = 0.3

export function BalanceMatrix({ summary }: { summary: BalanceSummary }) {
  const { activities, sizes, maxCell } = summary
  const uid = useId()
  const [picked, setPicked] = useState<{ activity: ActivityId; size: SizeId } | null>(null)
  const pickedRow = picked ? activities.find((row) => row.id === picked.activity) : undefined
  const pickedSize = picked ? SIZE_BUCKETS.find((size) => size.id === picked.size) : undefined
  const pickedCell = pickedRow && picked ? pickedRow.sizes[picked.size] : undefined
  // A partner's amounts are shares of the grand total, not rupiah: the heat stays right, the amounts show masked.
  const partner = useIsPartner()
  const idr = (value: number) => (partner ? secretText() : formatIDR(value))
  const compact = (value: number) => (partner ? secretText('count') : formatCompactIDR(value))

  function pick(activity: ActivityId, size: SizeId) {
    const same = picked?.activity === activity && picked.size === size
    haptic(same ? 5 : 6)
    setPicked(same ? null : { activity, size })
  }

  return (
    <Panel
      id="matrix-title"
      title="Aktivitas × ukuran saldo"
      className="shrink-0"
      action={
        <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span aria-hidden="true" className="size-2.5 border border-dashed border-danger bg-danger/20" />
          kecil + mengendap
        </span>
      }
    >
      <LayoutGroup id={`${uid}-matrix`}>
      <div className="-mx-1 overflow-x-auto px-1">
        <table className="w-full min-w-[19rem] border-collapse text-[11px] tabular-nums @md:text-xs">
          <caption className="sr-only">
            Total saldo user per tingkat aktivitas dan ukuran saldo, dengan jumlah user
          </caption>
          <thead>
            <tr className="text-muted-foreground">
              <th scope="col" className="pb-1.5 text-left font-normal">
                <span className="sr-only">aktivitas</span>
              </th>
              {SIZE_BUCKETS.map((size) => (
                <th
                  key={size.id}
                  scope="col"
                  className={cn('px-0.5 pb-1.5 text-right font-normal', SMALL_SIZES.includes(size.id) && 'text-warning')}
                >
                  {size.label}
                </th>
              ))}
              <th scope="col" className="pb-1.5 pl-1 text-right font-bold text-foreground">
                total
              </th>
            </tr>
          </thead>
          <tbody>
            {activities.map((row) => {
              const idle = IDLE_ACTIVITIES.includes(row.id)
              return (
                <tr key={row.id} className="border-t border-dashed border-border">
                  <th
                    scope="row"
                    className={cn('max-w-16 py-1 pr-1 text-left leading-tight font-normal text-balance', idle ? 'text-danger' : 'text-muted-foreground')}
                  >
                    {row.label}
                  </th>
                  {SIZE_BUCKETS.map((size) => {
                    const cell = row.sizes[size.id]
                    const hot = idle && SMALL_SIZES.includes(size.id)
                    const heat = maxCell > 0 ? (cell.total / maxCell) * MAX_HEAT : 0
                    const selected = picked?.activity === row.id && picked.size === size.id
                    return (
                      <td key={size.id} className="p-0.5">
                        <motion.button
                          type="button"
                          aria-pressed={selected}
                          aria-label={`${row.label} · ${size.label}: ${idr(cell.total)} dari ${cell.users} user`}
                          disabled={cell.users === 0}
                          whileTap={{ scale: 0.92 }}
                          onClick={() => pick(row.id, size.id)}
                          className={cn(
                            'relative flex w-full flex-col items-end px-1 py-1 lowercase transition-opacity select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground disabled:cursor-default pointer-coarse:py-1.5',
                            hot && 'border border-dashed border-danger/80',
                            cell.users === 0 && 'text-muted-foreground/50',
                            picked && !selected && 'opacity-60',
                          )}
                          style={{
                            backgroundColor: `color-mix(in oklch, var(${hot ? '--danger' : '--foreground'}) ${Math.round(
                              (hot ? heat + 0.08 : heat) * 100,
                            )}%, transparent)`,
                          }}
                        >
                          {selected && (
                            <motion.span
                              layoutId="pick"
                              aria-hidden="true"
                              className="pointer-events-none absolute -inset-px border border-foreground"
                              transition={SNAP_SPRING}
                            />
                          )}
                          <span className="font-bold">{cell.users === 0 ? '·' : compact(cell.total)}</span>
                          <span className="hidden text-[10px] text-muted-foreground @md:block">
                            {cell.users > 0 ? `${cell.users.toLocaleString('id-ID')}u` : ''}
                          </span>
                        </motion.button>
                      </td>
                    )
                  })}
                  <td className="py-1 pl-1 text-right font-bold">{compact(row.total)}</td>
                </tr>
              )
            })}
            <tr className="border-t border-foreground">
              <th scope="row" className="py-1 pr-1 text-left font-bold">
                total
              </th>
              {sizes.map((size) => (
                <td key={size.id} className="px-1 py-1 text-right font-bold">
                  <span className="block">{compact(size.total)}</span>
                  <span className="block text-[10px] font-normal text-muted-foreground">
                    {formatPercent(share(size.total, summary.total))}
                  </span>
                </td>
              ))}
              <td className="py-1 pl-1 text-right font-bold">{compact(summary.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      </LayoutGroup>

      <p className="flex border-t border-dashed border-border pt-2">
        <ScrubReadout hint="ketuk sel untuk rincian" align="start">
          {pickedRow && pickedSize && pickedCell && (
            <>
              <span className="font-bold text-foreground">
                {pickedRow.label} · {pickedSize.label}
              </span>
              <span className="text-foreground">{idr(pickedCell.total)}</span>
              <span>{pickedCell.users.toLocaleString('id-ID')} user</span>
              <span>{formatPercent(share(pickedCell.total, summary.total))} saldo</span>
            </>
          )}
        </ScrubReadout>
      </p>
    </Panel>
  )
}
