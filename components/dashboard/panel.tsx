'use client'

import { motion, useReducedMotion } from 'motion/react'
import { LINE_VARIANTS, PANEL_VARIANTS } from '@/components/orders/touch'
import { cn } from '@/lib/utils'

export type Source = 'ping' | 'nokosly'

export function Panel({
  title,
  id,
  action,
  className,
  bodyClassName,
  scroller = false,
  children,
}: {
  title: string
  id: string
  action?: React.ReactNode
  className?: string
  bodyClassName?: string
  /** The body scrolls on its own; opened rows inside it scroll into view within it. */
  scroller?: boolean
  children: React.ReactNode
}) {
  const reduceMotion = useReducedMotion()
  // In a phone tab pane, which scrolls itself, a panel that could shrink below its content collapsed and spilled past
  // its border; it shrinks only in the lg grid, or when its body scrolls on its own.
  const shrink = scroller ? 'min-h-0' : 'lg:min-h-0'
  return (
    <section
      aria-labelledby={id}
      className={cn('frame @container flex flex-col border border-border bg-card', shrink, className)}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-dashed border-border bg-foreground/[0.025] px-3 py-2 sm:px-4">
        <h2 id={id} className="flex items-center gap-2 text-xs font-bold tracking-wide">
          <span aria-hidden="true" className="text-success">
            {'>'}
          </span>
          {title}
        </h2>
        {action}
      </div>
      {/* Rows inside print in one after another, like the order details. */}
      <motion.div
        data-scroller={scroller || undefined}
        variants={PANEL_VARIANTS}
        initial={reduceMotion ? false : 'hidden'}
        animate="show"
        className={cn('flex flex-1 flex-col gap-3 p-3 sm:p-4', shrink, bodyClassName)}
      >
        {children}
      </motion.div>
    </section>
  )
}

export function Swatch({ source, className }: { source: Source; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-block size-2.5 shrink-0',
        source === 'ping' ? 'bg-foreground' : 'hatch border border-foreground',
        className,
      )}
    />
  )
}

export function Row({
  label,
  value,
  source,
  total,
}: {
  label: React.ReactNode
  value: React.ReactNode
  source?: Source
  total?: boolean
}) {
  return (
    <motion.div
      variants={LINE_VARIANTS}
      className={cn(
        'flex items-baseline gap-2 py-1 text-xs @md:text-sm',
        total && 'mt-1 border-t border-foreground pt-2 font-bold',
      )}
    >
      {source && <Swatch source={source} className="self-center" />}
      <span className={cn('min-w-0', !total && 'text-muted-foreground')}>{label}</span>
      <span aria-hidden="true" className="min-w-4 flex-1 translate-y-[-0.25em] border-b border-dotted border-border" />
      <span className="shrink-0 tabular-nums">{value}</span>
    </motion.div>
  )
}

export function Stat({
  label,
  value,
  layout = 'stack',
}: {
  label: React.ReactNode
  value: React.ReactNode
  layout?: 'stack' | 'row'
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 border border-dashed border-current/30 px-2.5 py-1.5',
        layout === 'row' ? 'items-baseline justify-between gap-3' : 'flex-col gap-0.5',
      )}
    >
      <dt className={cn('text-[11px] opacity-70 @md:text-xs', layout === 'row' ? 'min-w-0 text-pretty' : 'truncate')}>{label}</dt>
      <dd className={cn('font-bold tabular-nums', layout === 'row' ? 'shrink-0 text-sm' : 'truncate text-xs @md:text-sm')}>
        {value}
      </dd>
    </div>
  )
}

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'highlight' | 'alert' | 'muted' | 'neutral'

const toneClass: Record<Tone, string> = {
  success: 'bg-success text-background',
  warning: 'bg-warning text-background',
  danger: 'bg-danger text-background',
  info: 'bg-info text-background',
  highlight: 'bg-highlight text-background',
  alert: 'border border-danger text-danger',
  muted: 'border border-dashed border-muted-foreground text-muted-foreground',
  neutral: 'border border-current',
}

export const toneDotClass: Record<Tone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  highlight: 'bg-highlight',
  alert: 'border border-danger',
  muted: 'border border-dashed border-muted-foreground',
  neutral: 'border border-current',
}

export function Tag({
  children,
  tone = 'neutral',
  pulse,
  className,
}: {
  children: React.ReactNode
  tone?: Tone
  pulse?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap px-1.5 py-1 text-[11px] leading-none font-bold transition-colors',
        toneClass[tone],
        className,
      )}
    >
      {pulse && <span aria-hidden="true" className="size-1.5 animate-pulse bg-current motion-reduce:animate-none" />}
      {children}
    </span>
  )
}
