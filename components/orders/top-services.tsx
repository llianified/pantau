'use client'

import { FadeScroller } from '@/components/fade-scroller'
import { formatIDR } from '@/lib/format'
import type { ServiceRank } from '@/lib/order-types'
import { cn } from '@/lib/utils'

function successPercent(service: ServiceRank) {
  const ended = service.done + service.failed
  return ended > 0 ? Math.round((service.done / ended) * 100) : null
}

/** Today's best earning services in one scrollable line, so the feed below keeps its height. */
export function TopServices({ services }: { services: ServiceRank[] }) {
  return (
    <section aria-labelledby="services-title" className="flex min-w-0 items-center gap-2 text-[11px] sm:text-xs">
      <h2 id="services-title" className="shrink-0 font-bold">
        <span aria-hidden="true" className="text-muted-foreground">
          {'> '}
        </span>
        terlaris<span className="hidden sm:inline"> hari ini</span>
      </h2>
      {services.length === 0 ? (
        <p className="truncate text-muted-foreground">-- belum ada order yang selesai atau batal hari ini</p>
      ) : (
        <FadeScroller className="min-w-0 flex-1">
          <ol className="flex w-max gap-2">
            {services.map((service, index) => {
              const percent = successPercent(service)
              return (
                <li
                  key={service.service}
                  className={cn(
                    'flex items-baseline gap-1.5 border border-dashed px-2 py-1 tabular-nums',
                    service.lowSuccess ? 'border-danger' : 'border-border',
                  )}
                >
                  <span className="text-muted-foreground">
                    <span className="sr-only">peringkat </span>
                    {index + 1}
                  </span>
                  <span className="font-bold lowercase">{service.service}</span>
                  <span>
                    <span className="sr-only">margin </span>
                    {formatIDR(service.margin)}
                  </span>
                  <span className="text-muted-foreground">
                    {service.done.toLocaleString('id-ID')}
                    <span className="sr-only"> order</span> selesai
                  </span>
                  {percent !== null && (
                    <span className={service.lowSuccess ? 'font-bold text-danger' : 'text-muted-foreground'}>
                      {percent}%<span className="sr-only"> sukses{service.lowSuccess && ', rendah'}</span>
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
        </FadeScroller>
      )}
    </section>
  )
}
