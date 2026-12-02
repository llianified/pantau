'use client'

import { LayoutGroup, motion, useAnimate, useReducedMotion } from 'motion/react'
import { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import { haptic, SNAP_SPRING, SYNC } from '@/components/orders/touch'
import { cn } from '@/lib/utils'

export type TabDef<T extends string> = { readonly id: T; readonly label: string }

// A swipe has to travel this far, and mostly sideways, before it counts as switching tabs rather than scrolling.
const SWIPE_DISTANCE = 56
const SWIPE_SLOPE = 1.4

/** Which way the last tab change went (1 = forward), so a pane slides in from the side the user swiped from. */
const TabDirection = createContext<1 | -1>(1)

export function DashboardTabs<T extends string>({
  tabs,
  active,
  onChange,
  label = 'Bagian dashboard',
}: {
  tabs: readonly TabDef<T>[]
  active: T
  onChange: (id: T) => void
  label?: string
}) {
  const uid = useId()
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  function select(id: T) {
    if (id === active) return
    haptic(6)
    onChange(id)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1
    const next =
      event.key === 'ArrowRight'
        ? (index + 1) % tabs.length
        : event.key === 'ArrowLeft'
          ? (index - 1 + tabs.length) % tabs.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null
    if (next === null) return
    event.preventDefault()
    select(tabs[next].id)
    tabRefs.current[next]?.focus()
  }

  return (
    <LayoutGroup id={`${uid}-tabs`}>
      <div
        role="tablist"
        aria-label={label}
        className="isolate grid shrink-0 overflow-hidden border border-border lg:hidden"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      >
        {tabs.map((tab, index) => {
          const selected = tab.id === active
          return (
            <motion.button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el
              }}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`pane-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              whileTap={{ scale: 0.95 }}
              onClick={() => select(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                'relative flex min-h-12 min-w-0 items-center justify-center border-r border-border py-1 text-xs transition-colors duration-200 select-none last:border-r-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-inset pointer-coarse:min-h-14',
                selected ? 'font-bold text-background' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {selected && (
                <motion.span
                  layoutId="indicator"
                  aria-hidden="true"
                  className="absolute inset-0 bg-foreground"
                  transition={SNAP_SPRING}
                />
              )}
              {/* Number above the label, like a bottom nav: five tabs share a phone's width, so one line cut "hari ini". */}
              <span className="relative flex min-w-0 flex-col items-center gap-0.5 px-0.5 text-center leading-tight">
                <span aria-hidden="true" className={cn('text-[10px] font-normal', !selected && 'opacity-50')}>
                  {index + 1}
                </span>
                <span className="text-balance break-words">{tab.label}</span>
              </span>
            </motion.button>
          )
        })}
      </div>
    </LayoutGroup>
  )
}

/** True when the touch started on something that scrolls sideways itself, which should keep the gesture. */
function startsInSideScroller(target: EventTarget | null, boundary: HTMLElement) {
  let node = target instanceof HTMLElement ? target : null
  while (node && node !== boundary) {
    if (node.dataset.noSwipe !== undefined) return true
    if (node.scrollWidth > node.clientWidth + 1) {
      const overflow = getComputedStyle(node).overflowX
      if (overflow === 'auto' || overflow === 'scroll') return true
    }
    node = node.parentElement
  }
  return false
}

/**
 * Holds the tab panes. Below lg a sideways swipe moves to the neighbouring tab; panes slide in from the swiped side.
 */
export function SwipePanes<T extends string>({
  tabs,
  active,
  onChange,
  className,
  children,
}: {
  tabs: readonly TabDef<T>[]
  active: T
  onChange: (id: T) => void
  className?: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const index = Math.max(0, tabs.findIndex((tab) => tab.id === active))
  const [previous, setPrevious] = useState(index)
  const [direction, setDirection] = useState<1 | -1>(1)
  if (index !== previous) {
    setPrevious(index)
    setDirection(index > previous ? 1 : -1)
  }

  return (
    <TabDirection.Provider value={direction}>
      <div
        ref={ref}
        className={className}
        onTouchStart={(event) => {
          const touch = event.touches[0]
          const ignore =
            event.touches.length > 1 ||
            window.matchMedia('(min-width: 1024px)').matches ||
            (ref.current !== null && startsInSideScroller(event.target, ref.current))
          start.current = ignore ? null : { x: touch.clientX, y: touch.clientY }
        }}
        onTouchEnd={(event) => {
          const from = start.current
          start.current = null
          if (!from) return
          const touch = event.changedTouches[0]
          const dx = touch.clientX - from.x
          const dy = touch.clientY - from.y
          if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * SWIPE_SLOPE) return
          const next = Math.min(tabs.length - 1, Math.max(0, index + (dx < 0 ? 1 : -1)))
          if (next === index) return
          haptic(6)
          onChange(tabs[next].id)
        }}
      >
        {children}
      </div>
    </TabDirection.Provider>
  )
}

export function TabPane<T extends string>({
  id,
  active,
  className,
  children,
}: {
  id: T
  active: T
  /** Grid position; panes all enter together, so it no longer delays anything. */
  order?: number
  className?: string
  children: React.ReactNode
}) {
  const [scope, animate] = useAnimate<HTMLDivElement>()
  const reduceMotion = useReducedMotion()
  const direction = useContext(TabDirection)
  const isActive = id === active
  const wasActive = useRef(isActive)

  // Tabs only exist below lg, so this replay only fires when a mobile pane is switched into view.
  useEffect(() => {
    if (isActive && !wasActive.current) {
      animate(
        scope.current,
        reduceMotion ? { opacity: [0, 1] } : { opacity: [0, 1], x: [direction * 28, 0] },
        SYNC,
      )
    }
    wasActive.current = isActive
  }, [isActive, animate, scope, direction, reduceMotion])

  return (
    <motion.div
      ref={scope}
      id={`pane-${id}`}
      role="tabpanel"
      data-scroller
      aria-labelledby={`tab-${id}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SYNC}
      className={cn(
        'h-full min-h-0 flex-col overflow-y-auto overscroll-contain lg:flex',
        isActive ? 'flex' : 'hidden',
        className,
      )}
    >
      {children}
    </motion.div>
  )
}
