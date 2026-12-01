'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useId, useRef, useState } from 'react'
import { Swatch, Tag } from '@/components/dashboard/panel'
import { Scrambled, useScramble } from '@/components/motion/scramble'
import { Secret } from '@/components/motion/secret'
import { ENTER_EASE, haptic, revealInScroller } from '@/components/orders/touch'
import { TopupDetail } from '@/components/topups/topup-detail'
import {
  ArrivalGlow,
  feedKey,
  OPEN_TRANSITION,
  OpenRail,
  ToggleGlyph,
  useArrivals,
  usePressScan,
} from '@/components/touch/row-parts'
import { useIsPartner } from '@/components/viewer-context'
import { formatIDR, formatTime } from '@/lib/format'
import { ISSUE_TONE, TOPUP_STATUS_TONE } from '@/lib/status-tones'
import type { FeedTopup } from '@/lib/topup-types'
import { cn } from '@/lib/utils'

const GRID =
  'lg:grid lg:grid-cols-[4.5rem_minmax(0,1.3fr)_minmax(0,1fr)_7rem_7rem_5.5rem_9.5rem] lg:items-center lg:gap-3 xl:grid-cols-[4.5rem_minmax(0,1.3fr)_minmax(0,1fr)_7.5rem_7.5rem_6rem_15rem]'

const COLUMNS = ['waktu', 'user', 'referensi', 'dibayar', 'saldo masuk', 'bonus', 'status']

// Settled top-ups fade toward this floor over two hours; 0.7 keeps muted text above WCAG AA contrast on black.
const DIM_FLOOR = 0.7
const DIM_FROM_MS = 5 * 60_000
const DIM_UNTIL_MS = 2 * 60 * 60_000

function rowOpacity(topup: FeedTopup, now: number) {
  if (topup.status === 'menunggu' || topup.issue) return 1
  const age = now - Date.parse(topup.createdAt)
  const faded = Math.min(1, Math.max(0, (age - DIM_FROM_MS) / (DIM_UNTIL_MS - DIM_FROM_MS)))
  return Math.round((1 - faded * (1 - DIM_FLOOR)) * 100) / 100
}

function Bonus({ topup, partner }: { topup: FeedTopup; partner: boolean }) {
  // A partner's feed zeroes the bonus; null still marks a source without one.
  if (partner && topup.bonus !== null) return <Secret format="idr-signed" />
  if (!topup.bonus) return <span className="text-muted-foreground">—</span>
  return <span>{formatIDR(topup.bonus, { sign: true })}</span>
}

function StatusCell({ topup, open }: { topup: FeedTopup; open: boolean }) {
  return (
    <span className="flex items-center justify-end gap-1.5">
      {topup.issue && (
        <Tag tone={ISSUE_TONE}>
          !<span className="sr-only">masalah:</span>
          <span className="hidden xl:inline">{topup.issue}</span>
        </Tag>
      )}
      {topup.settledBy === 'manual' && (
        <Tag>
          <span className="sr-only">dilunasi </span>manual
        </Tag>
      )}
      <Tag tone={TOPUP_STATUS_TONE[topup.status]} pulse={topup.status === 'menunggu'}>
        {topup.status}
      </Tag>
      <ToggleGlyph open={open} />
    </span>
  )
}

function TopupRow({
  topup,
  arrived,
  opacity,
  open,
  onToggle,
}: {
  topup: FeedTopup
  arrived: boolean
  opacity: number
  open: boolean
  onToggle: () => void
}) {
  const reduceMotion = useReducedMotion()
  const partner = useIsPartner()
  const progress = useScramble(arrived)
  const id = useId()
  const itemRef = useRef<HTMLLIElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const press = usePressScan()
  const typed = (text: string, salt: number) => <Scrambled text={text} progress={progress} salt={salt} />
  const time = formatTime(topup.createdAt)
  const headerId = `${id}-header`
  const panelId = `${id}-panel`

  return (
    <motion.li
      ref={itemRef}
      className={cn(
        'relative isolate border-b border-dashed border-border last:border-b-0',
        arrived && !open && 'overflow-hidden',
      )}
      initial={arrived && !reduceMotion ? { height: 0 } : false}
      animate={{ height: 'auto' }}
      transition={{ duration: 0.45, ease: ENTER_EASE }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation()
          onToggle()
          buttonRef.current?.focus()
        }
      }}
    >
      {arrived && <ArrivalGlow />}

      {/* An open header sticks to the top of the feed so its top-up stays named while the details scroll past. */}
      <h3 className={cn(open && 'sticky top-0 z-10 bg-background')}>
        <button
          ref={buttonRef}
          id={headerId}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          onPointerDown={press.onPointerDown}
          style={{ '--row-opacity': open ? 1 : opacity } as React.CSSProperties}
          className={cn(
            'group relative isolate flex w-full flex-col gap-1 px-3 py-2 text-left text-xs lowercase opacity-(--row-opacity) transition-[background-color,opacity] select-none hover:bg-secondary hover:opacity-100 focus-visible:bg-secondary focus-visible:opacity-100 focus-visible:outline-none pointer-coarse:gap-1.5 pointer-coarse:py-3 sm:px-4',
            GRID,
            open && 'bg-secondary/70',
          )}
        >
          {topup.issue && <span aria-hidden="true" className="absolute inset-0 -z-20 bg-danger/5" />}
          {press.scan}
          <OpenRail open={open} />

          {/* mobile: two stacked lines */}
          <span className="flex items-center justify-between gap-2 lg:hidden">
            <span className="flex min-w-0 items-center gap-2">
              <Swatch source={topup.source} />
              <span className="sr-only">{topup.source}</span>
              <span className="truncate font-bold tabular-nums">
                {partner ? <Secret /> : typed(formatIDR(topup.paid), 1)}
              </span>
              <span className="truncate normal-case text-muted-foreground">{typed(topup.user ?? '—', 2)}</span>
            </span>
            <StatusCell topup={topup} open={open} />
          </span>
          <span className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground lg:hidden">
            <span className="flex min-w-0 gap-2 tabular-nums">
              <span>{typed(time, 3)}</span>
              <span className="truncate normal-case">{typed(topup.reference, 4)}</span>
            </span>
            <span className="flex shrink-0 gap-2 tabular-nums">
              <span>
                <span className="sr-only">saldo masuk </span>
                {partner ? <Secret /> : formatIDR(topup.credited)}
              </span>
              {!partner && !!topup.bonus && <Bonus topup={topup} partner={partner} />}
            </span>
          </span>

          {/* desktop: one row per top-up */}
          <span className="hidden tabular-nums text-muted-foreground lg:block">{typed(time, 3)}</span>
          <span className="hidden min-w-0 items-center gap-2 lg:flex">
            <Swatch source={topup.source} />
            <span className="sr-only">{topup.source}</span>
            <span className="truncate normal-case">{typed(topup.user ?? '—', 2)}</span>
          </span>
          <span className="hidden truncate normal-case tabular-nums text-muted-foreground lg:block">
            {typed(topup.reference, 4)}
          </span>
          <span className="hidden text-right font-bold tabular-nums lg:block">
            {partner ? <Secret /> : typed(formatIDR(topup.paid), 1)}
          </span>
          <span className="hidden text-right tabular-nums lg:block">{partner ? <Secret /> : formatIDR(topup.credited)}</span>
          <span className="hidden text-right tabular-nums lg:block">
            <Bonus topup={topup} partner={partner} />
          </span>
          <span className="hidden lg:block">
            <StatusCell topup={topup} open={open} />
          </span>
        </button>
      </h3>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="detail"
            id={panelId}
            role="region"
            aria-labelledby={headerId}
            className="overflow-hidden bg-secondary/30"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{
              height: 0,
              opacity: 0,
              transition: { height: { ...OPEN_TRANSITION, duration: 0.32 }, opacity: { duration: 0.18 } },
            }}
            transition={{ height: OPEN_TRANSITION, opacity: { duration: 0.2 } }}
            onAnimationComplete={() => {
              if (open && itemRef.current) revealInScroller(itemRef.current, !reduceMotion)
            }}
          >
            <TopupDetail topup={topup} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  )
}

export function TopupList({
  topups,
  now,
  loading,
  filtered,
  onOpenChange,
}: {
  topups: FeedTopup[]
  now: string
  loading: boolean
  filtered: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const arrivals = useArrivals(topups)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const nowMs = Date.parse(now)

  function toggle(key: string) {
    const next = openKey === key ? null : key
    haptic(next ? 9 : 5)
    setOpenKey(next)
    onOpenChange?.(next !== null)
  }

  return (
    <section
      aria-labelledby="feed-title"
      aria-busy={loading}
      className="flex min-h-0 flex-1 flex-col border border-border"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-dashed border-border px-3 py-2 sm:px-4">
        <h2 id="feed-title" className="text-xs font-bold">
          <span aria-hidden="true" className="text-muted-foreground">
            {'> '}
          </span>
          feed topup
          <span aria-hidden="true" className="terminal-cursor ml-1" />
        </h2>
        <span className="flex items-center gap-2">
          <span aria-live="polite" className="flex">
            {arrivals.keys.size > 0 && (
              <motion.span
                key={arrivals.batch}
                className="flex"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: [0, 1, 1, 0], y: [4, 0, 0, 0] }}
                transition={{ duration: 4, times: [0, 0.08, 0.8, 1] }}
              >
                <Tag tone="info">+{arrivals.keys.size} baru</Tag>
              </motion.span>
            )}
          </span>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {loading ? 'memfilter…' : `${topups.length} terbaru`}
          </span>
        </span>
      </div>

      <div
        aria-hidden="true"
        className={cn('hidden shrink-0 border-b border-border px-3 py-1.5 text-[11px] text-muted-foreground sm:px-4', GRID)}
      >
        {COLUMNS.map((column, index) => (
          <span key={column} className={cn(index >= 3 && 'text-right', column === 'status' && 'pr-7')}>
            {column}
          </span>
        ))}
      </div>

      {topups.length > 0 ? (
        <ul
          data-scroller
          className={cn(
            'relative min-h-0 flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]',
            loading && 'opacity-50',
          )}
        >
          {topups.map((topup) => {
            const key = feedKey(topup)
            return (
              <TopupRow
                key={key}
                topup={topup}
                arrived={arrivals.keys.has(key)}
                opacity={rowOpacity(topup, nowMs)}
                open={openKey === key}
                onToggle={() => toggle(key)}
              />
            )
          })}
        </ul>
      ) : (
        <p className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground text-pretty">
          <span aria-hidden="true">{'> '}</span>
          {filtered ? 'tidak ada topup untuk filter ini' : 'belum ada topup'}
        </p>
      )}
    </section>
  )
}
