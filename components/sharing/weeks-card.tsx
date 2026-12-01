'use client'

import { Panel, Swatch, Tag } from '@/components/dashboard/panel'
import { AccordionItem, DetailLine, DetailNote, useAccordion } from '@/components/touch/accordion-item'
import { formatDay, formatIDR, formatUSD } from '@/lib/format'
import type { ProfitSharing, SharingWeek } from '@/lib/profit-sharing-types'
import { cn } from '@/lib/utils'

const GRID = 'grid items-center gap-3 grid-cols-[minmax(0,1fr)_auto] @md:grid-cols-[minmax(0,1fr)_7.5rem_7rem_7.5rem]'
const PARTNER_GRID = 'grid items-center gap-3 grid-cols-[minmax(0,1fr)_auto] @md:grid-cols-[minmax(0,1fr)_7.5rem_7rem]'

function WeekHeader({ week, owner }: { week: SharingWeek; owner: boolean }) {
  return (
    <span className={cn('text-xs @md:text-sm', owner ? GRID : PARTNER_GRID)}>
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="truncate">{formatDay(week.week)}</span>
        {week.current && (
          <Tag tone="info" pulse>
            berjalan
          </Tag>
        )}
      </span>
      <span className="hidden text-right tabular-nums text-muted-foreground @md:block">{formatUSD(week.usedUsd)}</span>
      <span className="text-right tabular-nums">
        <span className="block font-bold">{formatIDR(week.owed)}</span>
        <span className="block text-[10px] text-muted-foreground @md:hidden">
          {owner && week.profit ? (
            <span className={cn(week.profit.total < 0 && 'text-danger')}>profit {formatIDR(week.profit.total)}</span>
          ) : (
            `modal ${formatUSD(week.usedUsd)}`
          )}
        </span>
      </span>
      {owner && (
        <span
          className={cn(
            'hidden text-right font-bold tabular-nums @md:block',
            week.profit && week.profit.total < 0 && 'text-danger',
          )}
        >
          {week.profit ? formatIDR(week.profit.total) : '—'}
        </span>
      )}
    </span>
  )
}

export function WeeksCard({ sharing }: { sharing: ProfitSharing }) {
  const weeks = [...sharing.weeks].reverse().slice(0, 12)
  const owner = sharing.profit !== null
  const accordion = useAccordion<string>()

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
              owner ? GRID : PARTNER_GRID,
            )}
          >
            <span>minggu</span>
            <span className="hidden text-right @md:block">modal terpakai</span>
            <span className="text-right">hak teman</span>
            {owner && <span className="hidden text-right @md:block">profit</span>}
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
                  header={<WeekHeader week={week} owner={owner} />}
                >
                  <DetailLine label="modal terpakai" value={formatUSD(week.usedUsd)} />
                  <DetailLine label="modal kembali" value={formatIDR(week.principal)} />
                  <DetailLine label="+ komisi" value={formatIDR(week.commission)} />
                  <DetailLine label="= hak teman" value={formatIDR(week.owed)} strong />
                  {week.profit && (
                    <>
                      <DetailLine
                        label={
                          <>
                            <Swatch source="ping" className="size-2" />
                            profit ping
                          </>
                        }
                        value={formatIDR(week.profit.ping)}
                        tone={week.profit.ping < 0 ? 'danger' : undefined}
                      />
                      <DetailLine
                        label={
                          <>
                            <Swatch source="nokosly" className="size-2" />
                            profit nokosly
                          </>
                        }
                        value={formatIDR(week.profit.nokosly)}
                        tone={week.profit.nokosly < 0 ? 'danger' : undefined}
                      />
                      <DetailLine label="dari modal teman" value={formatIDR(week.profit.capital)} />
                      {kept !== null && (
                        <DetailLine
                          label="sisa setelah komisi"
                          value={formatIDR(kept)}
                          tone={kept < 0 ? 'danger' : 'success'}
                        />
                      )}
                    </>
                  )}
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
