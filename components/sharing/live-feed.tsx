'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Panel, Swatch } from '@/components/dashboard/panel'
import { formatIDR, formatTime } from '@/lib/format'
import type { ProfitSharing } from '@/lib/profit-sharing-types'
import { cn } from '@/lib/utils'

type FeedEvent = { id: number; at: string; kind: 'ping' | 'nokosly' | 'paid'; amount: number; name?: string }

const MAX_EVENTS = 8

function diffEvents(previous: ProfitSharing, next: ProfitSharing): Omit<FeedEvent, 'id'>[] {
  const events: Omit<FeedEvent, 'id'>[] = []
  for (const kind of ['ping', 'nokosly'] as const) {
    const amount = next.totals[kind] - previous.totals[kind]
    if (amount !== 0) events.push({ at: next.generatedAt, kind, amount })
  }
  for (const partner of next.partners) {
    const before = previous.partners.find((candidate) => candidate.id === partner.id)
    const amount = before ? partner.paid - before.paid : 0
    if (amount !== 0) events.push({ at: next.generatedAt, kind: 'paid', amount, name: partner.name })
  }
  return events
}

/** Profit only arrives as running totals, so new orders are the difference between two consecutive polls. */
function useProfitFeed(sharing: ProfitSharing) {
  const [previous, setPrevious] = useState(sharing)
  const [events, setEvents] = useState<FeedEvent[]>([])

  if (sharing.generatedAt !== previous.generatedAt) {
    setPrevious(sharing)
    // A new start date recalculates all history at once; that jump is not new profit.
    if (sharing.startDate === previous.startDate) {
      const firstId = (events[0]?.id ?? 0) + 1
      const fresh = diffEvents(previous, sharing).map((event, index) => ({ ...event, id: firstId + index }))
      if (fresh.length > 0) setEvents([...fresh.reverse(), ...events].slice(0, MAX_EVENTS))
    }
  }

  return events
}

function describe(event: FeedEvent) {
  const source = event.kind === 'ping' ? 'Ping' : 'Nokosly'
  if (event.kind === 'paid') {
    return event.amount > 0 ? `Dicatat dikirim ke ${event.name}` : `Catatan kiriman ${event.name} dikoreksi`
  }
  return event.amount > 0 ? `Untung baru dari ${source}` : `${source} turun (refund/promo)`
}

export function LiveFeed({
  sharing,
  refreshSeconds,
  className,
}: {
  sharing: ProfitSharing
  refreshSeconds: number
  className?: string
}) {
  const events = useProfitFeed(sharing)

  return (
    <Panel title="untung baru masuk" id="sharing-feed" className={className}>
      <p className="text-xs text-muted-foreground text-pretty">
        {'# '}Dicek tiap {refreshSeconds} detik. Tiap ada order selesai, untungnya muncul di sini.
      </p>

      <div aria-live="polite">
        {events.length === 0 ? (
          <p className="border border-dashed border-border p-3 text-center text-xs text-muted-foreground text-pretty">
            Belum ada yang baru sejak halaman ini dibuka. Tunggu sebentar ya
            <span aria-hidden="true" className="terminal-cursor ml-1" />
          </p>
        ) : (
          <ol className="flex flex-col">
            <AnimatePresence initial={false}>
              {events.map((event) => (
                <motion.li
                  key={event.id}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                  className="flex items-baseline gap-2 border-b border-dashed border-border py-1.5 text-xs last:border-0"
                >
                  <time dateTime={event.at} className="shrink-0 text-muted-foreground tabular-nums">
                    {formatTime(event.at)}
                  </time>
                  {event.kind === 'paid' ? (
                    <span aria-hidden="true" className="size-2.5 shrink-0 self-center border border-muted-foreground" />
                  ) : (
                    <Swatch source={event.kind} className="self-center" />
                  )}
                  <span className="min-w-0 flex-1 truncate">{describe(event)}</span>
                  <span
                    className={cn(
                      'shrink-0 font-bold tabular-nums',
                      event.kind === 'paid' ? 'text-foreground' : event.amount > 0 ? 'text-success' : 'text-danger',
                    )}
                  >
                    {formatIDR(event.amount, { sign: true })}
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        )}
      </div>
    </Panel>
  )
}
