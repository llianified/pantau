'use client'

import { useId, useRef, useState } from 'react'
import { HourChart } from '@/components/orders/hour-chart'
import { type RankItem, RankStrip } from '@/components/orders/rank-strip'
import type { OrderFeed } from '@/lib/order-types'
import { cn } from '@/lib/utils'

const TABS = [
  { key: 'layanan', label: 'layanan', note: 'top 5 · menurut margin' },
  { key: 'negara', label: 'negara', note: 'top 5 · menurut margin' },
  { key: 'jam', label: 'per jam', note: 'wib · garis putus = kemarin' },
] as const

type TabKey = (typeof TABS)[number]['key']

type InsightsData = Pick<OrderFeed, 'services' | 'countries' | 'hours' | 'pace' | 'generatedAt'>

function serviceItems(feed: InsightsData): RankItem[] {
  return feed.services.map((s) => ({ ...s, key: s.service.toLowerCase(), name: s.service }))
}

function countryItems(feed: InsightsData): RankItem[] {
  return feed.countries.map((c) => ({ ...c, key: c.iso ?? c.country.toLowerCase(), name: c.country, tag: c.iso }))
}

/** Today's leaders in one box: best earning services, best earning countries, and orders per hour against yesterday. */
export function OrderInsights({ feed }: { feed: InsightsData }) {
  const [tab, setTab] = useState<TabKey>('layanan')
  const uid = useId()
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const current = TABS.find((t) => t.key === tab) ?? TABS[0]

  function moveFocus(event: React.KeyboardEvent, index: number) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const next = (index + step + TABS.length) % TABS.length
    setTab(TABS[next].key)
    tabRefs.current[next]?.focus()
  }

  return (
    <section aria-labelledby={`${uid}-title`} className="flex shrink-0 flex-col border border-border">
      <div className="flex items-center justify-between gap-2 border-b border-dashed border-border py-1.5 pr-1.5 pl-2.5">
        <h2 id={`${uid}-title`} className="truncate text-xs font-bold">
          <span aria-hidden="true" className="text-muted-foreground">
            {'> '}
          </span>
          terlaris hari ini
        </h2>
        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden text-[11px] text-muted-foreground lg:inline">{current.note}</span>
          <div role="tablist" aria-label="Tampilkan" className="flex border border-dashed border-border">
            {TABS.map((t, index) => {
              const selected = t.key === tab
              return (
                <button
                  key={t.key}
                  ref={(el) => {
                    tabRefs.current[index] = el
                  }}
                  type="button"
                  role="tab"
                  id={`${uid}-tab-${t.key}`}
                  aria-selected={selected}
                  aria-controls={`${uid}-panel`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setTab(t.key)}
                  onKeyDown={(event) => moveFocus(event, index)}
                  className={cn(
                    'flex h-6 items-center px-2 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground pointer-coarse:h-8 pointer-coarse:px-2.5',
                    selected ? 'bg-foreground font-bold text-background' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${tab}`} className="h-20">
        {tab === 'layanan' && (
          <RankStrip
            items={serviceItems(feed)}
            label="Layanan terlaris hari ini menurut margin"
            empty="belum ada order yang selesai atau batal hari ini"
          />
        )}
        {tab === 'negara' && (
          <RankStrip
            items={countryItems(feed)}
            label="Negara terlaris hari ini menurut margin"
            empty="belum ada order yang selesai atau batal hari ini"
          />
        )}
        {tab === 'jam' && <HourChart hours={feed.hours} pace={feed.pace} now={feed.generatedAt} />}
      </div>
    </section>
  )
}
