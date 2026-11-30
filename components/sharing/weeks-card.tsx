import { Panel, Tag } from '@/components/dashboard/panel'
import { formatDay, formatIDR } from '@/lib/format'
import type { ProfitSharing } from '@/lib/profit-sharing-types'
import { cn } from '@/lib/utils'

export function WeeksCard({ sharing }: { sharing: ProfitSharing }) {
  const weeks = [...sharing.weeks].reverse().slice(0, 12)

  return (
    <Panel title="riwayat mingguan" id="sharing-weeks" className="h-full" bodyClassName="overflow-y-auto">
      {weeks.length === 0 ? (
        <p className="text-xs text-muted-foreground"># belum ada minggu sejak tanggal mulai.</p>
      ) : (
        <table className="w-full text-xs @md:text-sm">
          <caption className="sr-only">Profit bersih per minggu dan kumulatifnya</caption>
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th scope="col" className="py-1.5 font-normal">minggu</th>
              <th scope="col" className="py-1.5 text-right font-normal">profit</th>
              <th scope="col" className="py-1.5 text-right font-normal">kumulatif</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week.week} className="border-b border-dashed border-border last:border-0">
                <th scope="row" className="py-1.5 text-left font-normal">
                  <span className="flex flex-wrap items-center gap-2">
                    {formatDay(week.week)}
                    {week.current && <Tag tone="info">berjalan</Tag>}
                  </span>
                </th>
                <td className={cn('py-1.5 text-right font-bold tabular-nums', week.profit < 0 && 'text-danger')}>
                  {formatIDR(week.profit)}
                </td>
                <td className="py-1.5 text-right tabular-nums text-muted-foreground">
                  {week.current ? '—' : formatIDR(week.cumulative)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  )
}
