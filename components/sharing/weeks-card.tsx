import { Panel, Tag } from '@/components/dashboard/panel'
import { formatDay, formatIDR, formatUSD } from '@/lib/format'
import type { ProfitSharing } from '@/lib/profit-sharing-types'
import { cn } from '@/lib/utils'

export function WeeksCard({ sharing }: { sharing: ProfitSharing }) {
  const weeks = [...sharing.weeks].reverse().slice(0, 12)
  const owner = sharing.profit !== null

  return (
    <Panel title="riwayat mingguan" id="sharing-weeks" className="h-full" bodyClassName="overflow-y-auto">
      {weeks.length === 0 ? (
        <p className="text-xs text-muted-foreground"># belum ada minggu sejak tanggal mulai.</p>
      ) : (
        <table className="w-full text-xs @md:text-sm">
          <caption className="sr-only">
            {`Modal teman yang terpakai order ${sharing.sharedProviders.join(' + ')} di Ping dan Nokosly per minggu, dan hak teman dari situ`}
          </caption>
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th scope="col" className="py-1.5 font-normal">minggu</th>
              <th scope="col" className="py-1.5 text-right font-normal">modal terpakai</th>
              <th scope="col" className="py-1.5 text-right font-normal">hak teman</th>
              {owner && <th scope="col" className="py-1.5 text-right font-normal">profit</th>}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week.week} className="border-b border-dashed border-border last:border-0">
                <th scope="row" className="py-1.5 text-left align-top font-normal">
                  <span className="flex flex-wrap items-center gap-2">
                    {formatDay(week.week)}
                    {week.current && <Tag tone="info">berjalan</Tag>}
                  </span>
                </th>
                <td className="py-1.5 text-right align-top tabular-nums">{formatUSD(week.usedUsd)}</td>
                <td className="py-1.5 pl-3 text-right align-top tabular-nums">
                  <span className="block font-bold">{formatIDR(week.owed)}</span>
                  <span className="block whitespace-nowrap text-[10px] text-muted-foreground @md:text-[11px]">
                    komisi {formatIDR(week.commission)}
                  </span>
                </td>
                {week.profit && (
                  <td className="py-1.5 pl-3 text-right align-top tabular-nums">
                    <span className={cn('block font-bold', week.profit.total < 0 && 'text-danger')}>
                      {formatIDR(week.profit.total)}
                    </span>
                    <span className="flex flex-col whitespace-nowrap text-[10px] text-muted-foreground @md:flex-row @md:justify-end @md:gap-2 @md:text-[11px]">
                      <span>
                        <span className="sr-only">Ping </span>
                        <span aria-hidden="true">ping </span>
                        {formatIDR(week.profit.ping)}
                      </span>
                      <span>
                        <span className="sr-only">Nokosly </span>
                        <span aria-hidden="true">noko </span>
                        {formatIDR(week.profit.nokosly)}
                      </span>
                    </span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  )
}
