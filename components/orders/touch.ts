'use client'

import type { Variants } from 'motion/react'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

export const ENTER_EASE = [0.16, 1, 0.3, 1] as const

export const SNAP_SPRING = { type: 'spring', stiffness: 520, damping: 42, mass: 0.8 } as const

/** Children of an opened order print in line by line, like a terminal writing to the screen. */
export const PANEL_VARIANTS: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.05 } },
}

export const LINE_VARIANTS: Variants = {
  hidden: { opacity: 0, clipPath: 'inset(0 100% 0 0)' },
  show: {
    opacity: 1,
    clipPath: 'inset(0 0% 0 0)',
    transition: { duration: 0.4, ease: ENTER_EASE },
    // A lingering clip would cut off focus rings and the pulse around the live step.
    transitionEnd: { clipPath: 'none' },
  },
}

/** A short tick on devices with a vibration motor; silently ignored everywhere else. */
export function haptic(pattern: number | number[] = 8) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern)
}

/** Wall clock that ticks while the component is mounted, for countdowns and running timers. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])
  return now
}

export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** Scrolls the nearest `[data-scroller]` just enough to bring `element` in, keeping its top edge visible. */
// Roughly the height a folded page summary hands to the list below it.
const FOLD_HEADROOM = 240

/**
 * Scroll handler for a feed list that reports when it leaves or returns to its top, so the page can fold its summary.
 * It only folds when the list stays scrollable once it grows, or it would snap back to the top and unfold again.
 */
export function useScrollFold(onScrolledChange?: (scrolled: boolean) => void) {
  const scrolled = useRef(false)
  return useCallback(
    (event: React.UIEvent<HTMLElement>) => {
      const { scrollTop, scrollHeight, clientHeight } = event.currentTarget
      const next = scrolled.current ? scrollTop > 2 : scrollTop > 24 && scrollHeight - clientHeight > FOLD_HEADROOM
      if (next === scrolled.current) return
      scrolled.current = next
      onScrolledChange?.(next)
    },
    [onScrolledChange],
  )
}

export function revealInScroller(element: HTMLElement, smooth: boolean) {
  const scroller = element.closest<HTMLElement>('[data-scroller]')
  if (!scroller) return
  const box = scroller.getBoundingClientRect()
  const item = element.getBoundingClientRect()
  const above = item.top - box.top
  const below = item.bottom - box.bottom
  const top = above < 0 ? above : below > 0 ? Math.min(below, above) : 0
  if (top !== 0) scroller.scrollBy({ top, behavior: smooth ? 'smooth' : 'auto' })
}
