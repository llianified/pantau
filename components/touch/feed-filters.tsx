'use client'

import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef } from 'react'
import { Swatch, type Tone, toneDotClass } from '@/components/dashboard/panel'
import { FadeScroller } from '@/components/fade-scroller'
import { haptic, SNAP_SPRING } from '@/components/orders/touch'
import { type OrderSource, SOURCE_FILTERS, type SourceFilter } from '@/lib/order-types'
import { cn } from '@/lib/utils'

const chipClass =
  'relative isolate flex h-8 shrink-0 items-center gap-1.5 border px-2.5 text-xs transition-colors duration-200 select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-offset-1 focus-visible:ring-offset-background pointer-coarse:h-10 pointer-coarse:px-3'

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

/**
 * A strip of status chips with one sliding indicator. `alertKey` turns red while its badge is above zero.
 */
export function StatusChips<T extends string>({
  options,
  value,
  onChange,
  tones,
  badges,
  alertKey,
  labels,
  label = 'Filter status',
}: {
  options: readonly T[]
  value: T
  onChange: (next: T) => void
  tones: Partial<Record<T, Tone>>
  badges: Partial<Record<T, number>>
  alertKey?: T
  /** Chip text for options that should not read as their key. */
  labels?: Partial<Record<T, string>>
  label?: string
}) {
  const uid = useId()
  const strip = useCenterSelected(value)

  return (
    <div ref={strip} className="min-w-0">
      <LayoutGroup id={`${uid}-status`}>
        <FadeScroller role="group" aria-label={label} className="flex min-w-0 gap-1.5 py-px">
          {options.map((option) => {
            const selected = value === option
            const badge = badges[option]
            const alert = option === alertKey && (badge ?? 0) > 0
            const tone = tones[option]
            return (
              <motion.button
                key={option}
                type="button"
                data-filter={option}
                aria-pressed={selected}
                whileTap={{ scale: 0.93 }}
                onClick={() => {
                  if (selected) return
                  haptic(6)
                  onChange(option)
                }}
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
                {labels?.[option] ?? option}
                {badge !== undefined && badge > 0 && <span className="tabular-nums opacity-80">{badge}</span>}
              </motion.button>
            )
          })}
        </FadeScroller>
      </LayoutGroup>
    </div>
  )
}

/**
 * semua / ping / nokosly, with an indicator that slides between the segments.
 * `compact` shows only the source swatches below `sm`, so the segment fits beside the status chips on a phone.
 */
export function SourceSegment({
  value,
  onChange,
  compact = false,
  className,
}: {
  value: SourceFilter
  onChange: (next: SourceFilter) => void
  compact?: boolean
  className?: string
}) {
  const uid = useId()
  return (
    <LayoutGroup id={`${uid}-source`}>
      <div role="group" aria-label="Filter sumber" className={cn('flex shrink-0 border border-border', className)}>
        {SOURCE_FILTERS.map((source) => {
          const selected = value === source
          return (
            <motion.button
              key={source}
              type="button"
              aria-pressed={selected}
              title={compact ? (source === 'semua' ? 'semua sumber' : source) : undefined}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                if (selected) return
                haptic(6)
                onChange(source)
              }}
              className={cn(
                'relative isolate flex h-8 items-center justify-center gap-1.5 border-r border-border px-3 text-xs transition-colors duration-200 select-none last:border-r-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-inset pointer-coarse:h-10 sm:flex-none',
                compact ? 'flex-none' : 'flex-1',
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
              {source === 'semua'
                ? compact && (
                    <span aria-hidden="true" className="flex gap-0.5 sm:hidden">
                      <Swatch source="ping" className={cn('size-2', selected && 'bg-background')} />
                      <Swatch source="nokosly" className={cn('size-2', selected && 'border-background')} />
                    </span>
                  )
                : (
                    <Swatch
                      source={source as OrderSource}
                      className={cn('size-2', selected && (source === 'ping' ? 'bg-background' : 'border-background'))}
                    />
                  )}
              <span className={cn(compact && 'sr-only sm:not-sr-only')}>{source}</span>
            </motion.button>
          )
        })}
      </div>
    </LayoutGroup>
  )
}
