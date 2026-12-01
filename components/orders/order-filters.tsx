'use client'

import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef } from 'react'
import { Swatch, toneDotClass } from '@/components/dashboard/panel'
import { FadeScroller } from '@/components/fade-scroller'
import { haptic, SNAP_SPRING } from '@/components/orders/touch'
import {
  type FeedQuery,
  type OrderFeed,
  type OrderSource,
  SOURCE_FILTERS,
  STATUS_FILTERS,
  type StatusFilter,
} from '@/lib/order-types'
import { ISSUE_TONE, ORDER_STATUS_TONE } from '@/lib/status-tones'
import { cn } from '@/lib/utils'

const filterTone: Partial<Record<StatusFilter, keyof typeof toneDotClass>> = {
  aktif: ORDER_STATUS_TONE.aktif,
  selesai: ORDER_STATUS_TONE.selesai,
  batal: ORDER_STATUS_TONE.batal,
  gagal: ORDER_STATUS_TONE.gagal,
  masalah: ISSUE_TONE,
}

const chipClass =
  'relative isolate flex h-8 shrink-0 items-center gap-1.5 border px-2.5 text-xs transition-colors duration-200 select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-offset-1 focus-visible:ring-offset-background pointer-coarse:h-10 pointer-coarse:px-3'

function count(summary: OrderFeed['summary'], key: 'active' | 'issues') {
  return (summary.ping?.[key] ?? 0) + (summary.nokosly?.[key] ?? 0)
}

/** Centers the chosen chip in its horizontal strip, so the next option on either side is always in reach of a thumb. */
function useCenterSelected(selected: string) {
  const strip = useRef<HTMLDivElement>(null)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    const chip = strip.current?.querySelector<HTMLElement>(`[data-filter="${selected}"]`)
    const scroller = chip?.parentElement
    if (!chip || !scroller || scroller.scrollWidth <= scroller.clientWidth) return
    const box = scroller.getBoundingClientRect()
    const item = chip.getBoundingClientRect()
    const left = scroller.scrollLeft + (item.left - box.left) - (box.width - item.width) / 2
    scroller.scrollTo({ left, behavior: reduceMotion ? 'auto' : 'smooth' })
  }, [selected, reduceMotion])

  return strip
}

export function OrderFilters({
  query,
  onChange,
  summary,
}: {
  query: FeedQuery
  onChange: (query: FeedQuery) => void
  summary: OrderFeed['summary']
}) {
  const uid = useId()
  const strip = useCenterSelected(query.status)
  const badges: Partial<Record<StatusFilter, number>> = {
    aktif: count(summary, 'active'),
    masalah: count(summary, 'issues'),
  }

  function choose(next: FeedQuery) {
    if (next.status === query.status && next.source === query.source) return
    haptic(6)
    onChange(next)
  }

  return (
    <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div ref={strip} className="min-w-0">
        <LayoutGroup id={`${uid}-status`}>
          <FadeScroller role="group" aria-label="Filter status" className="flex min-w-0 gap-1.5 py-px">
            {STATUS_FILTERS.map((status) => {
              const selected = query.status === status
              const badge = badges[status]
              const alert = status === 'masalah' && (badge ?? 0) > 0
              const tone = filterTone[status]
              return (
                <motion.button
                  key={status}
                  type="button"
                  data-filter={status}
                  aria-pressed={selected}
                  whileTap={{ scale: 0.93 }}
                  onClick={() => choose({ ...query, status })}
                  className={cn(
                    chipClass,
                    selected
                      ? cn('font-bold text-background', alert ? 'border-danger' : 'border-foreground')
                      : alert
                        ? 'border-danger/70 text-danger hover:bg-danger/10'
                        : 'border-border text-muted-foreground hover:border-foreground hover:text-foreground',
                  )}
                >
                  {selected && (
                    <motion.span
                      layoutId="indicator"
                      aria-hidden="true"
                      className={cn('absolute -inset-px -z-10', alert ? 'bg-danger' : 'bg-foreground')}
                      transition={SNAP_SPRING}
                    />
                  )}
                  {tone && !(selected && alert) && (
                    <span
                      aria-hidden="true"
                      className={cn('size-2 shrink-0', toneDotClass[tone], selected && 'ring-1 ring-background')}
                    />
                  )}
                  {status}
                  {badge !== undefined && badge > 0 && <span className="tabular-nums opacity-80">{badge}</span>}
                </motion.button>
              )
            })}
          </FadeScroller>
        </LayoutGroup>
      </div>

      <LayoutGroup id={`${uid}-source`}>
        <div role="group" aria-label="Filter sumber" className="flex shrink-0 border border-border">
          {SOURCE_FILTERS.map((source) => {
            const selected = query.source === source
            return (
              <motion.button
                key={source}
                type="button"
                aria-pressed={selected}
                whileTap={{ scale: 0.95 }}
                onClick={() => choose({ ...query, source })}
                className={cn(
                  'relative isolate flex h-8 flex-1 items-center justify-center gap-1.5 border-r border-border px-3 text-xs transition-colors duration-200 select-none last:border-r-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-inset pointer-coarse:h-10 sm:flex-none',
                  selected ? 'font-bold text-background' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {selected && (
                  <motion.span
                    layoutId="indicator"
                    aria-hidden="true"
                    className="absolute inset-0 -z-10 bg-foreground"
                    transition={SNAP_SPRING}
                  />
                )}
                {source !== 'semua' && (
                  <Swatch
                    source={source as OrderSource}
                    className={cn('size-2', selected && (source === 'ping' ? 'bg-background' : 'border-background'))}
                  />
                )}
                {source}
              </motion.button>
            )
          })}
        </div>
      </LayoutGroup>
    </div>
  )
}
