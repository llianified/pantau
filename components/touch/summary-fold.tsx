'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { SYNC, useMediaQuery } from '@/components/orders/touch'

const CRAMPED = '(max-width: 1023px), (max-height: 760px)'

/**
 * On small screens a feed page folds its summary into one line while the feed is scrolled or an item is open.
 * Tapping that line pins the summary open right away and scrolls the feed up in the same moment, so the page moves
 * once instead of scrolling first and unfolding only when the feed reaches its top.
 */
export function useSummaryFold(root: React.RefObject<HTMLElement | null>) {
  const cramped = useMediaQuery(CRAMPED)
  const [detailOpen, setDetailOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [pinned, setPinned] = useState(false)

  return {
    folded: cramped && !pinned && (detailOpen || scrolled),
    onOpenChange(open: boolean) {
      setDetailOpen(open)
      setPinned(false)
    },
    onScrolledChange(next: boolean) {
      setScrolled(next)
      if (next) setPinned(false)
    },
    expand() {
      setPinned(true)
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      root.current?.querySelector('[data-scroller]')?.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
    },
    /** A new filter remounts the feed at its top with nothing open. */
    reset() {
      setDetailOpen(false)
      setScrolled(false)
      setPinned(false)
    },
  }
}

/**
 * The full summary and its one-line stand-in share a single slot of the page's flex gap, so the swap animates as one
 * height change with no gap appearing or vanishing at either end.
 */
export function SummaryFold({
  folded,
  full,
  mini,
  className,
}: {
  folded: boolean
  full: React.ReactNode
  mini: React.ReactNode
  className?: string
}) {
  return (
    <div className="flex shrink-0 flex-col">
      <motion.div
        className={className ?? 'overflow-hidden'}
        initial={false}
        animate={folded ? { height: 0, opacity: 0 } : { height: 'auto', opacity: 1 }}
        transition={SYNC}
        inert={folded}
      >
        {full}
      </motion.div>
      <AnimatePresence initial={false}>
        {folded && (
          <motion.div
            key="mini-summary"
            className="overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={SYNC}
          >
            {mini}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
