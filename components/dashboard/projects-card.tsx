import { Panel, Swatch } from '@/components/dashboard/panel'
import { AnimatedNumber, type NumberFormat } from '@/components/motion/animated-number'
import type { OrderSource } from '@/lib/order-types'
import type { ProjectStats, Stats } from '@/lib/types'
import { cn } from '@/lib/utils'

const SOURCES: OrderSource[] = ['ping', 'nokosly']

type Metric = {
  label: string
  value: (p: ProjectStats) => number
  format?: NumberFormat
  group?: 'start'
}

const METRICS: Metric[] = [
  { label: 'bersih hari ini', value: (p) => p.today.net },
  { label: 'order hari ini', value: (p) => p.today.orders, format: 'count' },
  { label: 'bersih 7 hari', value: (p) => p.week.net, group: 'start' },
  { label: 'order 7 hari', value: (p) => p.week.orders, format: 'count' },
  { label: 'margin / order', value: (p) => (p.week.orders > 0 ? p.week.margin / p.week.orders : 0) },
  { label: 'bonus 7 hari', value: (p) => -p.week.bonus },
  { label: 'saldo user', value: (p) => p.wallets.total, group: 'start' },
  { label: 'user bersaldo', value: (p) => p.wallets.users, format: 'count' },
]

/** A partner sees margin one day at a time, so their table is today's numbers only; the server blanks the rest. */
const PARTNER_METRICS: Metric[] = [
  { label: 'bersih hari ini', value: (p) => p.today.net },
  { label: 'order hari ini', value: (p) => p.today.orders, format: 'count' },
  { label: 'margin / order', value: (p) => (p.today.orders > 0 ? p.today.margin / p.today.orders : 0) },
  { label: 'bonus hari ini', value: (p) => -p.today.bonus },
]

export function ProjectsCard({ stats, partner = false }: { stats: Stats; partner?: boolean }) {
  const { projects } = stats
  const metrics = partner ? PARTNER_METRICS : METRICS
  const shareOf = (source: OrderSource) => Math.max(0, partner ? projects[source].today.net : projects[source].week.net)
  const shareTotal = shareOf('ping') + shareOf('nokosly')
  const pingShare = shareTotal > 0 ? shareOf('ping') / shareTotal : 0.5

  return (
    <Panel id="projects-title" title="Per proyek" className="flex-1" bodyClassName="gap-3">
      <table className="w-full text-xs @md:text-sm">
        <caption className="sr-only">Perbandingan Ping dan Nokosly</caption>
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
          {metrics.map((metric) => (
            <tr
              key={metric.label}
              className={cn('border-t border-dashed border-border', metric.group === 'start' && 'border-foreground/60')}
            >
              <th scope="row" className="py-1.5 pr-2 text-left font-normal text-muted-foreground">
                {metric.label}
              </th>
              {SOURCES.map((source) => (
                <td key={source} className="py-1.5 pl-2 text-right font-bold">
                  <AnimatedNumber value={metric.value(projects[source])} format={metric.format ?? 'idr'} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-auto flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between text-[11px] text-muted-foreground tabular-nums">
          <span>{partner ? 'komposisi bersih hari ini' : 'komposisi bersih 7 hari'}</span>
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
