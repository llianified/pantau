import { Row, Tag } from '@/components/dashboard/panel'
import { formatDay, formatIDR } from '@/lib/format'
import type { ProfitSharing } from '@/lib/profit-sharing-types'
import { cn } from '@/lib/utils'

export function WeeksCard({ sharing }: { sharing: ProfitSharing }) {
  const weeks = [...sharing.weeks].reverse().slice(0, 12)

  return (
    <details className="group border border-border">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs font-bold sm:px-4 [&::-webkit-details-marker]:hidden">
        <span>
          <span aria-hidden="true" className="text-muted-foreground">
            {'> '}
          </span>
          untung per minggu
        </span>
        <span aria-hidden="true" className="font-normal text-muted-foreground group-open:hidden">
          [lihat]
        </span>
        <span aria-hidden="true" className="hidden font-normal text-muted-foreground group-open:inline">
          [tutup]
        </span>
      </summary>

      <div className="border-t border-dashed border-border p-3 sm:p-4">
        {weeks.length === 0 ? (
          <p className="text-xs text-muted-foreground"># Belum ada minggu sejak tanggal mulai.</p>
        ) : (
          <ul className="flex flex-col">
            {weeks.map((week) => (
              <li key={week.week}>
                <Row
                  label={
                    <span className="flex items-center gap-2">
                      Minggu {formatDay(week.week, { day: 'numeric', month: 'short' })}
                      {week.current && <Tag tone="info">sekarang</Tag>}
                    </span>
                  }
                  value={<span className={cn(week.profit < 0 && 'text-danger')}>{formatIDR(week.profit)}</span>}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  )
}
