'use client'

import { motion } from 'motion/react'
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { type Tone, toneDotClass } from '@/components/dashboard/panel'
import { ENTER_EASE } from '@/components/orders/touch'
import { cn } from '@/lib/utils'

type Box = { left: number; top: number; width: number; height: number }

type Flight = { id: number; from: Box; to: Box; tone: Tone; token: Node; target: HTMLElement }

type Landing = { id: number; box: Box; tone: Tone }

/**
 * Flies the tag inside `source` into the filter chip named by its `data-flight-to`, in the tone of its
 * `data-flight-tone`. The chip is found by its `data-filter` inside the nearest FlightProvider.
 */
type Launch = (source: HTMLElement) => void

const FlightContext = createContext<Launch | null>(null)

export const useFlight = () => useContext(FlightContext)

// Rows that change in the same refresh take off one after another instead of as one clump.
const STAGGER_MS = 110
const MAX_IN_FLIGHT = 6
const PATH_STEPS = 24
const TRAIL = [1, 2, 3]
const TRAIL_GAP_S = 0.045
const LANDING_SPREAD = 10

const ringClass: Record<Tone, string> = {
  success: 'border-success',
  warning: 'border-warning',
  danger: 'border-danger',
  info: 'border-info',
  highlight: 'border-highlight',
  alert: 'border-danger',
  muted: 'border-muted-foreground',
  neutral: 'border-foreground',
}

const toBox = ({ left, top, width, height }: DOMRect): Box => ({ left, top, width, height })

/** Laid out at this breakpoint and fully inside its scrolling feed, so a flight starts where the eye can follow it. */
export function isInView(element: HTMLElement) {
  const box = element.getBoundingClientRect()
  if (box.width === 0) return false
  const scroller = element.closest('[data-scroller]')?.getBoundingClientRect()
  return !scroller || (box.top >= scroller.top && box.bottom <= scroller.bottom)
}

/** The chip's box, slid back inside its strip when the strip is scrolled so the chip sits past an edge. */
function landingBox(target: HTMLElement): Box {
  const box = toBox(target.getBoundingClientRect())
  const strip = target.parentElement?.getBoundingClientRect()
  if (!strip || box.width >= strip.width) return box
  return { ...box, left: Math.min(Math.max(box.left, strip.left), strip.right - box.width) }
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/** A curved path from the tag's centre to the chip's centre, sampled into x/y keyframes. */
function planPath(from: Box, to: Box) {
  const dx = to.left + to.width / 2 - (from.left + from.width / 2)
  const dy = to.top + to.height / 2 - (from.top + from.height / 2)
  const distance = Math.hypot(dx, dy) || 1
  // Bend toward the lower side of the straight line: the tag leaves its row sideways, then climbs into the chip.
  const side = dx < 0 ? -1 : 1
  const bow = Math.min(90, distance * 0.3)
  const controlX = dx / 2 + (-dy / distance) * side * bow
  const controlY = dy / 2 + (dx / distance) * side * bow

  const x: number[] = []
  const y: number[] = []
  for (let step = 0; step <= PATH_STEPS; step++) {
    const t = easeInOut(step / PATH_STEPS)
    const u = 1 - t
    x.push(2 * u * t * controlX + t * t * dx)
    y.push(2 * u * t * controlY + t * t * dy)
  }
  return { x, y, side, duration: Math.min(1.1, 0.6 + distance / 1500) }
}

function FlightToken({ flight, onLand }: { flight: Flight; onLand: (flight: Flight) => void }) {
  const holder = useRef<HTMLSpanElement>(null)
  const path = useMemo(() => planPath(flight.from, flight.to), [flight.from, flight.to])
  const travel = { duration: path.duration, ease: 'linear' } as const

  // The token is a copy of the row's own tag, so what flies is exactly what the row shows.
  useLayoutEffect(() => {
    holder.current?.replaceChildren(flight.token)
  }, [flight.token])

  return (
    <>
      {TRAIL.map((place) => {
        const delay = place * TRAIL_GAP_S
        return (
          <motion.span
            key={place}
            className={cn('absolute size-1.5', toneDotClass[flight.tone])}
            style={{ left: flight.from.left + flight.from.width / 2 - 3, top: flight.from.top + flight.from.height / 2 - 3 }}
            initial={{ opacity: 0 }}
            animate={{ x: path.x, y: path.y, opacity: [0, 0.9 - place * 0.2, 0] }}
            transition={{
              x: { ...travel, delay },
              y: { ...travel, delay },
              opacity: { duration: path.duration, delay, times: [0, 0.3, 1] },
            }}
          />
        )
      })}
      <motion.span
        ref={holder}
        className="absolute flex"
        style={{ left: flight.from.left, top: flight.from.top }}
        animate={{
          x: path.x,
          y: path.y,
          scale: [1, 1.25, 1, 0.55],
          rotate: [0, -8 * path.side, 0],
          opacity: [1, 1, 1, 0],
        }}
        transition={{
          x: travel,
          y: travel,
          scale: { duration: path.duration, times: [0, 0.2, 0.75, 1], ease: 'easeOut' },
          rotate: { duration: path.duration, ease: 'easeInOut' },
          opacity: { duration: path.duration, times: [0, 0.5, 0.9, 1] },
        }}
        onAnimationComplete={() => onLand(flight)}
      />
    </>
  )
}

function LandingRing({ landing, onDone }: { landing: Landing; onDone: (id: number) => void }) {
  const { box } = landing
  return (
    <motion.span
      className={cn('absolute border-2', ringClass[landing.tone])}
      style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
      initial={{ opacity: 1, scaleX: 1, scaleY: 1 }}
      // Scaled per axis so the ring grows the same few pixels on every side of a wide chip.
      animate={{
        opacity: 0,
        scaleX: (box.width + LANDING_SPREAD * 2) / box.width,
        scaleY: (box.height + LANDING_SPREAD * 2) / box.height,
      }}
      transition={{ duration: 0.55, ease: ENTER_EASE }}
      onAnimationComplete={() => onDone(landing.id)}
    />
  )
}

/** Hosts the flights for everything inside it; tokens fly on a fixed layer, so no scroller or fold clips them. */
export function FlightProvider({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const nextId = useRef(0)
  const nextSlot = useRef(0)
  const [flights, setFlights] = useState<Flight[]>([])
  const [landings, setLandings] = useState<Landing[]>([])

  const launch = useCallback<Launch>((source) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const now = performance.now()
    const start = Math.max(now, nextSlot.current)
    nextSlot.current = start + STAGGER_MS

    window.setTimeout(() => {
      const token = source.firstElementChild
      const name = source.dataset.flightTo
      const target = name ? root.current?.querySelector<HTMLElement>(`[data-filter="${name}"]`) : null
      if (document.hidden || !source.isConnected || !token || !target || !isInView(source)) return
      nextId.current += 1
      const flight: Flight = {
        id: nextId.current,
        from: toBox(token.getBoundingClientRect()),
        to: landingBox(target),
        tone: (source.dataset.flightTone ?? 'neutral') as Tone,
        token: token.cloneNode(true),
        target,
      }
      setFlights((current) => (current.length >= MAX_IN_FLIGHT ? current : [...current, flight]))
    }, start - now)
  }, [])

  const land = useCallback((flight: Flight) => {
    setFlights((current) => current.filter((other) => other.id !== flight.id))
    setLandings((current) => [...current, { id: flight.id, box: flight.to, tone: flight.tone }])
    // The individual `scale` property, so the catch composes with the chip's own tap transform instead of fighting it.
    flight.target.animate?.({ scale: ['1', '1.1', '1'] }, { duration: 380, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' })
  }, [])

  const settle = useCallback((id: number) => {
    setLandings((current) => current.filter((landing) => landing.id !== id))
  }, [])

  return (
    <FlightContext value={launch}>
      <div ref={root} className="contents">
        {children}
      </div>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
        {flights.map((flight) => (
          <FlightToken key={flight.id} flight={flight} onLand={land} />
        ))}
        {landings.map((landing) => (
          <LandingRing key={landing.id} landing={landing} onDone={settle} />
        ))}
      </div>
    </FlightContext>
  )
}
