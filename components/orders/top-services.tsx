'use client'

import { FadeScroller } from '@/components/fade-scroller'
import { RollingNumber } from '@/components/motion/rolling-number'
import type { ServiceRank } from '@/lib/order-types'
import { cn } from '@/lib/utils'

const SEGMENTED = 'bg-[repeating-linear-gradient(90deg,currentColor_0_3px,transparent_3px_5px)]'

function successPercent(service: ServiceRank) {
  const ended = service.done + service.failed
  return ended > 0 ? Math.round((service.done / ended) * 100) : null
}

function ServiceCard({ service, rank, topMargin }: { service: ServiceRank; rank: number; topMargin: number }) {
  const percent = successPercent(service)
  const share = topMargin > 0 ? Math.max(4, Math.round((service.margin / topMargin) * 100)) : 0
  const leader = rank === 1

  return (
    <li
      className={cn(
        'relative flex w-44 shrink-0 snap-start flex-col gap-1.5 border border-dashed px-2.5 py-2 lg:w-auto',
        service.lowSuccess ? 'border-danger bg-danger/5' : leader ? 'border-warning/70 bg-warning/5' : 'border-border',
      )}
    >
      <div className="flex items-center gap-2 text-xs">
        <span
          className={cn(
            'shrink-0 px-1 font-bold tabular-nums',
            leader ? 'bg-warning text-background' : 'bg-muted-foreground/20 text-foreground',
          )}
        >
          <span className="sr-only">peringkat </span>
          {String(rank).padStart(2, '0')}
        </span>
        <span className="min-w-0 flex-1 truncate font-bold lowercase">{service.service}</span>
        {percent !== null && (
          <span
            className={cn(
              'shrink-0 tabular-nums',
              service.lowSuccess ? 'font-bold text-danger' : 'text-muted-foreground',
            )}
          >
            {service.lowSuccess && <span aria-hidden="true">{'! '}</span>}
            {percent}%<span className="sr-only"> sukses{service.lowSuccess && ', rendah'}</span>
          </span>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-base font-bold tabular-nums sm:text-lg">
          <span className="sr-only">margin </span>
          <RollingNumber value={service.margin} format="idr" goodWhen="up" />
        </span>
        <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
          ×{service.done.toLocaleString('id-ID')}
          <span className="sr-only"> order selesai</span>
        </span>
      </div>

      <div aria-hidden="true" className={cn('h-1.5 w-full text-muted-foreground/20', SEGMENTED)}>
        <div
          className={cn(
            'h-full transition-[width] duration-700 ease-out motion-reduce:transition-none',
            SEGMENTED,
            service.lowSuccess ? 'text-danger' : leader ? 'text-warning' : 'text-success',
          )}
          style={{ width: `${share}%` }}
        />
      </div>
    </li>
  )
}

/** Today's best earning services, one card per rank; the bar shows each margin against the leader's. */
export function TopServices({ services }: { services: ServiceRank[] }) {
  const topMargin = services[0]?.margin ?? 0

  return (
    <section aria-labelledby="services-title" className="flex shrink-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <h2 id="services-title" className="font-bold">
          <span aria-hidden="true" className="text-muted-foreground">
            {'> '}
          </span>
          terlaris hari ini
        </h2>
        <span className="text-[11px] text-muted-foreground">top {services.length || 5} · menurut margin</span>
      </div>

      {services.length === 0 ? (
        <p className="border border-dashed border-border px-2.5 py-2 text-xs text-muted-foreground">
          <span aria-hidden="true">{'// '}</span>belum ada order yang selesai atau batal hari ini
        </p>
      ) : (
        <FadeScroller className="snap-x snap-mandatory">
          <ol className="flex w-max gap-2 lg:grid lg:w-full lg:grid-cols-5">
            {services.map((service, index) => (
              <ServiceCard key={service.service} service={service} rank={index + 1} topMargin={topMargin} />
            ))}
          </ol>
        </FadeScroller>
      )}
    </section>
  )
}
