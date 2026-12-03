'use client'

import { Swatch } from '@/components/dashboard/panel'
import { AccordionItem, DetailLine, useAccordion } from '@/components/touch/accordion-item'
import { dayNet } from '@/lib/build-stats'
import { formatDay, formatIDR } from '@/lib/format'
import type { DailyPoint } from '@/lib/types'

/** The last days as accordion rows, opened with the 3D fold so it can be judged next to the flat one. */
export function FoldDemo({ daily }: { daily: DailyPoint[] }) {
  const { openKey, toggle } = useAccordion<string>(null)
  const days = daily.slice(-4).reverse()

  return (
    <ul className="flex flex-col divide-y divide-dashed divide-border border border-dashed border-border">
      {days.map((d) => (
        <AccordionItem
          key={d.day}
          open={openKey === d.day}
          onToggle={() => toggle(d.day)}
          headerClassName="px-3 py-2.5 text-xs"
          header={
            <span className="flex items-baseline justify-between gap-3">
              <span className="font-bold">{formatDay(d.day, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
              <span className="tabular-nums text-muted-foreground">{formatIDR(d.ping + d.nokosly)}</span>
            </span>
          }
        >
          <DetailLine
            label={
              <>
                <Swatch source="ping" className="size-2" />
                ping · {d.pingOrders} order
              </>
            }
            value={formatIDR(d.ping)}
          />
          <DetailLine
            label={
              <>
                <Swatch source="nokosly" className="size-2" />
                nokosly · {d.nokoslyOrders} order
              </>
            }
            value={formatIDR(d.nokosly)}
          />
          <DetailLine
            label="bonus"
            value={formatIDR(-(d.pingBonus + d.nokoslyBonus))}
            tone={d.pingBonus + d.nokoslyBonus > 0 ? 'danger' : 'muted'}
          />
          <DetailLine label="topup" value={formatIDR(d.pingTopup + d.nokoslyTopup, { sign: true })} tone="muted" />
          <DetailLine label="bersih" value={formatIDR(dayNet(d, 'ping') + dayNet(d, 'nokosly'))} strong />
        </AccordionItem>
      ))}
    </ul>
  )
}
