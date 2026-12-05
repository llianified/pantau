'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useId, useRef, useState } from 'react'
import { TiltPanel } from '@/components/motion/tilt-panel'
import { HourChart } from '@/components/orders/hour-chart'
import { type RankItem, RankStrip } from '@/components/orders/rank-strip'
import { SYNC } from '@/components/orders/touch'
import { WaCodeStrip } from '@/components/orders/wa-code-strip'
import type { OrderFeed } from '@/lib/order-types'
import { cn } from '@/lib/utils'

const TABS = [
  { key: 'layanan', label: 'layanan', title: 'terlaris hari ini', note: 'top 5 · menurut margin' },
  { key: 'negara', label: 'negara', title: 'terlaris hari ini', note: 'top 5 · menurut margin' },
  { key: 'jam', label: 'per jam', title: 'terlaris hari ini', note: 'wib · garis putus = kemarin' },
  { key: 'kode-wa', label: 'kode wa', title: 'kode wa hari ini', note: 'kurang dari 6 digit · top 5 provider' },
] as const

type TabKey = (typeof TABS)[number]['key']

type InsightsData = Pick<OrderFeed, 'services' | 'countries' | 'hours' | 'pace' | 'generatedAt' | 'waCodes'>

function serviceItems(feed: InsightsData): RankItem[] {
  return feed.services.map((s) => ({ ...s, key: s.service.toLowerCase(), name: s.service }))
}

function countryItems(feed: InsightsData): RankItem[] {
  return feed.countries.map((c) => ({ ...c, key: c.iso ?? c.country.toLowerCase(), name: c.country, tag: c.iso }))
}

/**
 * Today's leaders in one box: best earning services, best earning countries, orders per hour against yesterday, and
 * the providers whose WhatsApp codes came in shorter than 6 digits.
 */
export function OrderInsights({ feed }: { feed: InsightsData }) {
  const [tab, setTab] = useState<TabKey>('layanan')
  const reduceMotion = useReducedMotion()
  const uid = useId()
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const current = TABS.find((t) => t.key === tab) ?? TABS[0]
  const oddCodes = feed.waCodes.reduce((sum, row) => sum + row.odd, 0)

  function moveFocus(event: React.KeyboardEvent, index: number) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const next = (index + step + TABS.length) % TABS.length
    setTab(TABS[next].key)
    tabRefs.current[next]?.focus()
  }

  return (
    <TiltPanel maxTilt={3} className="shrink-0">
      <section aria-labelledby={`${uid}-title`} className="flex flex-col border border-border">
        <div className="flex items-center justify-between gap-2 border-b border-dashed border-border py-1.5 pr-1.5 pl-2.5">
          <h2 id={`${uid}-title`} className="truncate text-xs font-bold">
            <span aria-hidden="true" className="text-muted-foreground">
              {'> '}
            </span>
            {current.title}
          </h2>
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-[11px] text-muted-foreground lg:inline">{current.note}</span>
            <div role="tablist" aria-label="Tampilkan" className="flex border border-dashed border-border">
              {TABS.map((t, index) => {
                const selected = t.key === tab
                const flagged = t.key === 'kode-wa' && oddCodes > 0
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
                    data-flight-target={t.key === 'kode-wa' ? 'kode-wa' : undefined}
                    className={cn(
                      'flex h-6 items-center gap-1 px-2 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground pointer-coarse:h-8 pointer-coarse:px-2.5',
                      selected ? 'bg-foreground font-bold text-background' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {t.label}
                    {flagged && (
                      <span className="bg-warning px-1 font-bold text-background tabular-nums">
                        {oddCodes.toLocaleString('id-ID')}
                        <span className="sr-only"> kode kurang dari 6 digit</span>
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div
          role="tabpanel"
          id={`${uid}-panel`}
          aria-labelledby={`${uid}-tab-${tab}`}
          className="relative h-20 overflow-hidden [perspective:900px]"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={tab}
              className="h-full w-full will-change-transform"
              style={{ transformOrigin: 'center center', transformStyle: 'preserve-3d' }}
              initial={reduceMotion ? false : { rotateX: -50, opacity: 0, y: 6 }}
              animate={{ rotateX: 0, opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { rotateX: 50, opacity: 0, y: -6 }}
              transition={SYNC}
            >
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
              {tab === 'kode-wa' && <WaCodeStrip rows={feed.waCodes} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>
    </TiltPanel>
  )
}
