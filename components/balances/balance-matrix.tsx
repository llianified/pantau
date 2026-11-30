import { Panel } from '@/components/dashboard/panel'
import { type BalanceSummary, formatCompactIDR, formatPercent, share } from '@/lib/balance-summary'
import { IDLE_ACTIVITIES, SIZE_BUCKETS, SMALL_SIZES } from '@/lib/balance-types'
import { formatIDR } from '@/lib/format'
import { cn } from '@/lib/utils'

// Heat stays faint enough that foreground text keeps its contrast on the darkest cell.
const MAX_HEAT = 0.3

export function BalanceMatrix({ summary }: { summary: BalanceSummary }) {
  const { activities, sizes, maxCell } = summary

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
                    return (
                      <td key={size.id} className="p-0.5">
                        <div
                          className={cn(
                            'flex flex-col items-end px-1 py-1',
                            hot && 'border border-dashed border-danger/80',
                            cell.users === 0 && 'text-muted-foreground/50',
                          )}
                          style={{
                            backgroundColor: `color-mix(in oklch, var(${hot ? '--danger' : '--foreground'}) ${Math.round(
                              (hot ? heat + 0.08 : heat) * 100,
                            )}%, transparent)`,
                          }}
                          title={`${row.label} · ${size.label}: ${formatIDR(cell.total)} dari ${cell.users} user`}
                        >
                          <span className="font-bold">{cell.users === 0 ? '·' : formatCompactIDR(cell.total)}</span>
                          <span className="hidden text-[10px] text-muted-foreground @md:block">
                            {cell.users > 0 ? `${cell.users.toLocaleString('id-ID')}u` : ''}
                          </span>
                        </div>
                      </td>
                    )
                  })}
                  <td className="py-1 pl-1 text-right font-bold">{formatCompactIDR(row.total)}</td>
                </tr>
              )
            })}
            <tr className="border-t border-foreground">
              <th scope="row" className="py-1 pr-1 text-left font-bold">
                total
              </th>
              {sizes.map((size) => (
                <td key={size.id} className="px-1 py-1 text-right font-bold">
                  <span className="block">{formatCompactIDR(size.total)}</span>
                  <span className="block text-[10px] font-normal text-muted-foreground">
                    {formatPercent(share(size.total, summary.total))}
                  </span>
                </td>
              ))}
              <td className="py-1 pl-1 text-right font-bold">{formatCompactIDR(summary.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
