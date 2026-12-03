import { Panel, Swatch } from '@/components/dashboard/panel'
import { AnimatedNumber, type NumberFormat } from '@/components/motion/animated-number'
import { formatIDR, formatPercent } from '@/lib/format'
import type { OrderSource } from '@/lib/order-types'
import { relativeChange } from '@/lib/trend'
import type { Period, ProjectStats, Stats } from '@/lib/types'
import { cn } from '@/lib/utils'

const SOURCES: OrderSource[] = ['ping', 'nokosly']

type Metric = {
  label: string
  value: (p: ProjectStats) => number
  /** The same figure for the 7 days before, shown as a change next to the value. */
  previous?: (p: ProjectStats) => number
  format?: NumberFormat
  group?: 'start'
  /** Owner-only: the server blanks it for a partner, who sees it masked. */
  secret?: boolean
  /** Approximate for a source whose top-up fee was estimated. */
  topupFee?: boolean
}

const perOrder = (period: Period) => (period.orders > 0 ? period.margin / period.orders : 0)

const METRICS: Metric[] = [
  { label: 'bersih hari ini', value: (p) => p.today.net },
  { label: 'order hari ini', value: (p) => p.today.orders, format: 'count' },
  { label: 'bersih 7 hari', value: (p) => p.week.net, previous: (p) => p.prevWeek.net, group: 'start' },
  { label: 'order 7 hari', value: (p) => p.week.orders, previous: (p) => p.prevWeek.orders, format: 'count' },
  { label: 'margin/order', value: (p) => perOrder(p.week), previous: (p) => perOrder(p.prevWeek) },
  { label: 'bonus 7 hari', value: (p) => -p.week.bonus },
  { label: 'topup 7 hari', value: (p) => p.week.topup, format: 'idr-signed', topupFee: true },
  { label: 'saldo user', value: (p) => p.wallets.total, group: 'start', secret: true },
  { label: 'user bersaldo', value: (p) => p.wallets.users, format: 'count' },
]

const MAX_SHOWN_PERCENT = 999

/** ▲/▼ percent change against the 7 days before; every metric that shows one is better when it goes up. */
function TrendDelta({ current, previous, className }: { current: number; previous: number; className?: string }) {
  const change = relativeChange(current, previous)
  if (change === null) return null
  const percent = Math.min(Math.round(Math.abs(change) * 100), MAX_SHOWN_PERCENT)
  if (percent === 0) {
    return (
      <span className={cn('text-[10px] font-normal text-muted-foreground', className)}>
        ±0%<span className="sr-only"> dari 7 hari sebelumnya</span>
      </span>
    )
  }
  const up = change > 0
  return (
    <span className={cn('text-[10px] font-normal', up ? 'text-success' : 'text-danger', className)}>
      <span aria-hidden="true">{up ? '▲' : '▼'}</span>
      <span className="sr-only">{up ? 'naik ' : 'turun '}</span>
      {percent}
      {percent === MAX_SHOWN_PERCENT && '+'}%<span className="sr-only"> dari 7 hari sebelumnya</span>
    </span>
  )
}

export function ProjectsCard({ stats, partner = false }: { stats: Stats; partner?: boolean }) {
  const { projects, total } = stats
  const shareOf = (source: OrderSource) => Math.max(0, projects[source].week.net)
  const shareTotal = shareOf('ping') + shareOf('nokosly')
  const pingShare = shareTotal > 0 ? shareOf('ping') / shareTotal : 0.5

  return (
    <Panel
      id="projects-title"
      title="Per proyek"
      className="flex-1"
      bodyClassName="gap-3"
      action={
        // A partner gets nothing older than 7 days, so the week before stays off their header.
        partner ? (
          <p className="flex items-baseline gap-1.5 text-[11px] text-muted-foreground tabular-nums">
            <span>bersih 7 hari</span>
            <span className="font-bold text-foreground">{formatIDR(total.week.net)}</span>
          </p>
        ) : (
          <p className="flex items-baseline gap-1.5 text-[11px] text-muted-foreground tabular-nums">
            <span className="sr-only">Bersih 7 hari, dari 7 hari sebelumnya ke 7 hari terakhir:</span>
            <span>{formatIDR(total.prevWeek.net)}</span>
            <span aria-hidden="true">{'->'}</span>
            <span className="font-bold text-foreground">{formatIDR(total.week.net)}</span>
            <TrendDelta current={total.week.net} previous={total.prevWeek.net} className="text-[11px]" />
          </p>
        )
      }
    >
      <table className="w-full text-xs @md:text-sm">
        <caption className="sr-only">
          {partner ? 'Perbandingan Ping dan Nokosly' : 'Perbandingan Ping dan Nokosly, dengan perubahan 7 hari dari 7 hari sebelumnya'}
        </caption>
        <thead>
          <tr className="text-muted-foreground">
            <th scope="col" className="pb-2 text-left font-normal">
              <span className="sr-only">metrik</span>
            </th>
            {SOURCES.map((source) => (
              <th key={source} scope="col" className="pb-2 text-right font-bold text-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Swatch source={source} />
                  {source}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {METRICS.map((metric) => (
            <tr
              key={metric.label}
              className={cn('border-t border-dashed border-border', metric.group === 'start' && 'border-foreground/60')}
            >
              <th scope="row" className="py-1.5 pr-2 text-left font-normal text-muted-foreground">
                {metric.label}
              </th>
              {SOURCES.map((source) => (
                <td key={source} className="py-1.5 pl-2 text-right font-bold">
                  {/* Phones stack the change under the value; the desktop grid has no height to spare, so it sits beside it. */}
                  <span className="inline-flex flex-col items-end gap-0.5 lg:flex-row-reverse lg:items-baseline lg:gap-1.5">
                    <span>
                      {metric.topupFee && stats.estimatedTopupFee.includes(source) && '± '}
                      <AnimatedNumber
                        value={metric.value(projects[source])}
                        format={metric.format ?? 'idr'}
                        masked={partner && metric.secret}
                      />
                    </span>
                    {metric.previous && !partner && (
                      <TrendDelta
                        current={metric.value(projects[source])}
                        previous={metric.previous(projects[source])}
                        className="leading-none"
                      />
                    )}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <p className="text-[11px] text-muted-foreground text-pretty">
        # topup: kode unik yang dibayar user dikurangi fee gateway
        {stats.estimatedTopupFee.length > 0 &&
          `; fee cashi ${stats.estimatedTopupFee.join(' dan ')} tidak tercatat, diestimasi ${formatPercent(stats.cashiFeeRate * 100)}`}
        .
      </p>

      <div className="mt-auto flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between text-[11px] text-muted-foreground tabular-nums">
          <span>komposisi bersih 7 hari</span>
          <span>
            {Math.round(pingShare * 100)}% / {100 - Math.round(pingShare * 100)}%
          </span>
        </div>
        <div aria-hidden="true" className="flex h-3 border border-foreground">
          <span className="h-full bg-foreground transition-[width] duration-700 ease-out" style={{ width: `${pingShare * 100}%` }} />
          <span className="hatch h-full flex-1 text-foreground" />
        </div>
      </div>
    </Panel>
  )
}
