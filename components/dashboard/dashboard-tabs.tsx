'use client'

import { AnimatePresence, motion, useAnimate } from 'motion/react'
import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

export type TabDef<T extends string> = { readonly id: T; readonly label: string }

const ENTER_EASE = [0.16, 1, 0.3, 1] as const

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
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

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
    onChange(tabs[next].id)
    tabRefs.current[next]?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className="isolate grid shrink-0 overflow-hidden border border-border lg:hidden"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map((tab, index) => {
        const selected = tab.id === active
        return (
          <button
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
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              'relative flex h-11 items-center justify-center overflow-hidden border-r border-border text-xs transition-colors duration-200 last:border-r-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-inset',
              selected ? 'font-bold text-background' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <AnimatePresence initial={false}>
              {selected && (
                <motion.span
                  key="highlight"
                  aria-hidden="true"
                  className="absolute inset-0 bg-foreground"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                />
              )}
            </AnimatePresence>
            <span className="relative truncate px-1">
              <span aria-hidden="true" className={cn(!selected && 'opacity-50')}>
                {index + 1}:
              </span>
              {tab.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function TabPane<T extends string>({
  id,
  active,
  order,
  className,
  children,
}: {
  id: T
  active: T
  order: number
  className?: string
  children: React.ReactNode
}) {
  const [scope, animate] = useAnimate<HTMLDivElement>()
  const isActive = id === active
  const wasActive = useRef(isActive)

  // Tabs only exist below lg, so this replay only fires when a mobile pane is switched into view.
  useEffect(() => {
    if (isActive && !wasActive.current) {
      animate(scope.current, { opacity: [0, 1], y: [8, 0] }, { duration: 0.3, ease: ENTER_EASE })
    }
    wasActive.current = isActive
  }, [isActive, animate, scope])

  return (
    <motion.div
      ref={scope}
      id={`pane-${id}`}
      role="tabpanel"
      aria-labelledby={`tab-${id}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: order * 0.07, ease: ENTER_EASE }}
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
