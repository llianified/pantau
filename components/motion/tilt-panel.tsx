'use client'

import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { useRef } from 'react'
import { cn } from '@/lib/utils'

const SPRING = { stiffness: 160, damping: 18, mass: 0.6 }
// A finger that travels this far is scrolling or swiping panes, not pressing the card.
const PRESS_SLOP = 8

/**
 * Tilts its children in CSS 3D: toward the mouse, or under a pressing finger when `touch` is on.
 * Leave `touch` off for surfaces that scrub, so dragging a chart never rocks the card.
 */
export function TiltPanel({
  children,
  maxTilt = 9,
  touch = false,
  className,
}: {
  children: React.ReactNode
  maxTilt?: number
  touch?: boolean
  className?: string
}) {
  const reduceMotion = useReducedMotion()
  const rotateX = useSpring(0, SPRING)
  const rotateY = useSpring(0, SPRING)
  const glareX = useMotionValue(50)
  const glareY = useMotionValue(50)
  const glareOpacity = useSpring(0, SPRING)
  const glare = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, oklch(1 0 0 / 0.09), transparent 55%)`
  const pressStart = useRef<{ x: number; y: number } | null>(null)

  function tiltToward(e: React.PointerEvent<HTMLDivElement>, strength: number) {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    rotateY.set((px - 0.5) * maxTilt * 2 * strength)
    rotateX.set(-(py - 0.5) * maxTilt * 2 * strength)
    glareX.set(px * 100)
    glareY.set(py * 100)
    glareOpacity.set(1)
  }

  function reset() {
    pressStart.current = null
    rotateX.set(0)
    rotateY.set(0)
    glareOpacity.set(0)
  }

  function handleDown(e: React.PointerEvent<HTMLDivElement>) {
    if (reduceMotion || !touch || e.pointerType === 'mouse') return
    pressStart.current = { x: e.clientX, y: e.clientY }
    tiltToward(e, 0.8)
  }

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduceMotion) return
    if (e.pointerType === 'mouse') {
      tiltToward(e, 1)
      return
    }
    const start = pressStart.current
    if (!start) return
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > PRESS_SLOP) reset()
    else tiltToward(e, 0.8)
  }

  return (
    <div
      className={cn('flex flex-1 flex-col [perspective:1100px]', className)}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={reset}
      onPointerCancel={reset}
      onPointerLeave={reset}
    >
      <motion.div
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative flex flex-1 flex-col bg-background will-change-transform"
      >
        <div className="flex flex-1 flex-col">{children}</div>
        <motion.div
          aria-hidden="true"
          style={{ background: glare, opacity: glareOpacity }}
          className="pointer-events-none absolute inset-0 [transform:translateZ(1px)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 border border-dashed border-border [transform:translateZ(-14px)]"
        />
      </motion.div>
    </div>
  )
}
