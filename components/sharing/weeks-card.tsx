'use client'

import { Panel, Swatch, Tag } from '@/components/dashboard/panel'
import { Secret } from '@/components/motion/secret'
import { AccordionItem, DetailLine, DetailNote, useAccordion } from '@/components/touch/accordion-item'
import { formatDay, formatIDR, formatUSD } from '@/lib/format'
import type { ProfitSharing, SharingWeek } from '@/lib/profit-sharing-types'
import { cn } from '@/lib/utils'

const GRID = 'grid items-center gap-3 grid-cols-[minmax(0,1fr)_auto] @md:grid-cols-[minmax(0,1fr)_7.5rem_7rem_7.5rem]'

/** A week's profit; shown to friends too, masked only if it ever arrives as `null`. */
function Profit({ value }: { value: number | undefined }) {
  return value === undefined ? <Secret /> : formatIDR(value)
}

function WeekHeader({ week, peak }: { week: SharingWeek; peak: number }) {
  const scale = peak > 0 ? Math.min(Math.max(week.commission / peak, 0), 1) : 0
  return (
    <span className={cn('text-xs @md:text-sm', GRID)}>
      <span className="flex min-w-0 flex-col gap-1.5">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate">{formatDay(week.week)}</span>
          {week.current && (
            <Tag tone="info" pulse>
              berjalan
            </Tag>
          )}
        </span>
        <span aria-hidden="true" className="block h-1 w-full max-w-40 bg-foreground/10">
          <span
            className={cn(
              'block h-full transition-[width] duration-700 ease-out motion-reduce:transition-none',
              week.current ? 'bg-info' : 'bg-foreground/70',
            )}
            style={{ width: `${scale * 100}%` }}
          />
        </span>
      </span>
      <span className="hidden text-right tabular-nums text-muted-foreground @md:block">{formatUSD(week.usedUsd)}</span>
      <span className="text-right tabular-nums">
        <span className="block font-bold">{formatIDR(week.commission)}</span>
        <span className="block text-[10px] text-muted-foreground @md:hidden">
          <span className={cn(week.profit && week.profit.total < 0 && 'text-danger')}>
            profit <Profit value={week.profit?.total} />
          </span>
        </span>
      </span>
      <span
        className={cn(
          'hidden text-right font-bold tabular-nums @md:block',
          week.profit && week.profit.total < 0 && 'text-danger',
        )}
      >
        <Profit value={week.profit?.total} />
      </span>
    </span>
  )
}

export function WeeksCard({ sharing }: { sharing: ProfitSharing }) {
  const weeks = [...sharing.weeks].reverse().slice(0, 12)
  const accordion = useAccordion<string>()
  const peak = Math.max(0, ...weeks.map((week) => week.commission))

  return (
    <Panel title="riwayat mingguan" id="sharing-weeks" className="h-full" bodyClassName="overflow-y-auto" scroller>
      {weeks.length === 0 ? (
        <p className="text-xs text-muted-foreground"># belum ada minggu sejak tanggal mulai.</p>
      ) : (
        <div className="-mx-3 flex flex-col sm:-mx-4">
          <div
            aria-hidden="true"
            className={cn(
              'border-b border-border py-1.5 pr-11 pl-3 text-[11px] text-muted-foreground sm:pl-4 sm:pr-12',
              GRID,
            )}
          >
            <span>minggu</span>
            <span className="hidden text-right @md:block">modal terpakai</span>
            <span className="text-right">untung teman</span>
            <span className="hidden text-right @md:block">profit</span>
          </div>

          <ul aria-label={`Modal teman yang terpakai order ${sharing.sharedProviders.join(' + ')} per minggu`}>
            {weeks.map((week) => {
              const kept = week.profit ? week.profit.capital - week.commission : null
              return (
                <AccordionItem
                  key={week.week}
                  open={accordion.openKey === week.week}
                  onToggle={() => accordion.toggle(week.week)}
                  className="border-b border-dashed border-border last:border-b-0"
                  headerClassName="px-3 py-2 pointer-coarse:py-3 sm:px-4"
                  header={<WeekHeader week={week} peak={peak} />}
                >
                  <DetailLine label="modal terpakai" value={formatUSD(week.usedUsd)} />
                  <DetailLine label="untung teman" value={formatIDR(week.commission)} strong />
                  <DetailLine
                    label={
                      <>
                        <Swatch source="ping" className="size-2" />
                        profit ping
                      </>
                    }
                    value={<Profit value={week.profit?.ping} />}
                    tone={week.profit && week.profit.ping < 0 ? 'danger' : undefined}
                  />
                  <DetailLine
                    label={
                      <>
                        <Swatch source="nokosly" className="size-2" />
                        profit nokosly
                      </>
                    }
                    value={<Profit value={week.profit?.nokosly} />}
                    tone={week.profit && week.profit.nokosly < 0 ? 'danger' : undefined}
                  />
                  <DetailLine label="dari modal teman" value={<Profit value={week.profit?.capital} />} />
                  <DetailLine
                    label="sisa setelah untung teman"
                    value={<Profit value={kept ?? undefined} />}
                    tone={kept === null ? undefined : kept < 0 ? 'danger' : 'success'}
                  />
                  {week.current && <DetailNote>minggu ini masih berjalan; angkanya naik tiap ada order baru.</DetailNote>}
                </AccordionItem>
              )
            })}
          </ul>
        </div>
      )}
    </Panel>
  )
}
