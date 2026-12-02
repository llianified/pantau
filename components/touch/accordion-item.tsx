'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useId, useRef, useState } from 'react'
import { haptic, LINE_VARIANTS, PANEL_VARIANTS, revealInScroller } from '@/components/orders/touch'
import { OPEN_TRANSITION, OpenRail, ToggleGlyph, usePressScan } from '@/components/touch/row-parts'
import { cn } from '@/lib/utils'

/** One open item at a time, with the same tick as the order feed. */
export function useAccordion<K extends string>(initial: K | null = null) {
  const [openKey, setOpenKey] = useState<K | null>(initial)
  function toggle(key: K) {
    const next = openKey === key ? null : key
    haptic(next ? 9 : 5)
    setOpenKey(next)
  }
  return { openKey, toggle }
}

export function AccordionItem({
  open,
  onToggle,
  header,
  children,
  className,
  headerClassName,
  glyph = true,
  fold = false,
}: {
  open: boolean
  onToggle: () => void
  header: React.ReactNode
  children: React.ReactNode
  className?: string
  headerClassName?: string
  glyph?: boolean
  /** The panel swings down from its header in 3D instead of only growing. */
  fold?: boolean
}) {
  const reduceMotion = useReducedMotion()
  const id = useId()
  const itemRef = useRef<HTMLLIElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const press = usePressScan()

  return (
    <li
      ref={itemRef}
      className={cn('relative isolate', className)}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation()
          onToggle()
          buttonRef.current?.focus()
        }
      }}
    >
      <button
        ref={buttonRef}
        id={`${id}-header`}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={onToggle}
        onPointerDown={press.onPointerDown}
        className={cn(
          'group relative isolate flex w-full items-center gap-3 text-left lowercase transition-colors select-none hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none',
          open && 'bg-secondary/70',
          headerClassName,
        )}
      >
        {press.scan}
        <OpenRail open={open} />
        <span className="min-w-0 flex-1">{header}</span>
        {glyph && <ToggleGlyph open={open} />}
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="panel"
            id={`${id}-panel`}
            role="region"
            aria-labelledby={`${id}-header`}
            className="overflow-hidden bg-secondary/30"
            style={fold ? { transformOrigin: 'top', transformPerspective: 700 } : undefined}
            initial={{ height: 0, opacity: 0, ...(fold && { rotateX: -80 }) }}
            animate={{ height: 'auto', opacity: 1, ...(fold && { rotateX: 0 }) }}
            exit={{
              height: 0,
              opacity: 0,
              ...(fold && { rotateX: -80 }),
              transition: {
                height: { ...OPEN_TRANSITION, duration: 0.3 },
                opacity: { duration: 0.16 },
                rotateX: { ...OPEN_TRANSITION, duration: 0.28 },
              },
            }}
            transition={{ height: OPEN_TRANSITION, opacity: { duration: 0.2 }, rotateX: OPEN_TRANSITION }}
            onAnimationComplete={() => {
              if (open && itemRef.current) revealInScroller(itemRef.current, !reduceMotion)
            }}
          >
            <motion.div
              variants={PANEL_VARIANTS}
              initial={reduceMotion ? false : 'hidden'}
              animate="show"
              className="flex flex-col gap-1 border-t border-dashed border-border px-3 pt-2 pb-3"
            >
              {children}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}

/** A dotted-leader line that prints in with its panel. */
export function DetailLine({
  label,
  value,
  tone,
  strong,
}: {
  label: React.ReactNode
  value: React.ReactNode
  tone?: 'danger' | 'success' | 'warning' | 'muted'
  strong?: boolean
}) {
  return (
    <motion.div
      variants={LINE_VARIANTS}
      className={cn('flex items-baseline gap-2 py-0.5 text-xs', strong && 'mt-1 border-t border-foreground pt-1.5 font-bold')}
    >
      <span className={cn('flex min-w-0 items-center gap-1.5', !strong && 'text-muted-foreground')}>{label}</span>
      <span aria-hidden="true" className="min-w-3 flex-1 translate-y-[-0.25em] border-b border-dotted border-border" />
      <span
        className={cn(
          'shrink-0 text-right tabular-nums',
          tone === 'danger' && 'text-danger',
          tone === 'success' && 'text-success',
          tone === 'warning' && 'text-warning',
          tone === 'muted' && 'text-muted-foreground',
        )}
      >
        {value}
      </span>
    </motion.div>
  )
}

export function DetailNote({ children }: { children: React.ReactNode }) {
  return (
    <motion.p variants={LINE_VARIANTS} className="pt-1 text-[11px] text-muted-foreground text-pretty">
      {'# '}
      {children}
    </motion.p>
  )
}
