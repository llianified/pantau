'use client'

import type { Variants } from 'motion/react'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

export const ENTER_EASE = [0.16, 1, 0.3, 1] as const

/**
 * The one clock every enter, fold and grow runs on. Things that move in the same moment start and settle together
 * instead of cascading, so nothing waits on a neighbour.
 */
export const SYNC = { duration: 0.42, ease: ENTER_EASE } as const

export const SNAP_SPRING = { type: 'spring', stiffness: 520, damping: 42, mass: 0.8 } as const

/** Children of a panel print in all at once; kept as variants so nested lines inherit `hidden`/`show`. */
export const PANEL_VARIANTS: Variants = {
  hidden: {},
  show: {},
}

// Opacity and transform only, so every line animates on the compositor without repainting or relayout.
export const LINE_VARIANTS: Variants = {
  hidden: { opacity: 0, x: -6 },
  show: { opacity: 1, x: 0, transition: SYNC },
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

/**
 * Scrolls the nearest `[data-scroller]` just enough to bring `element` in, keeping its top edge visible. `growBy` is
 * height the element is about to gain, so the scroll can start while it is still growing.
 */
export function revealInScroller(element: HTMLElement, smooth: boolean, growBy = 0) {
  const scroller = element.closest<HTMLElement>('[data-scroller]')
  if (!scroller) return
  const box = scroller.getBoundingClientRect()
  const item = element.getBoundingClientRect()
  const above = item.top - box.top
  const below = item.bottom + growBy - box.bottom
  const top = above < 0 ? above : below > 0 ? Math.min(below, above) : 0
  if (top !== 0) scroller.scrollBy({ top, behavior: smooth ? 'smooth' : 'auto' })
}
