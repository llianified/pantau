'use client'

import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from 'motion/react'

const SPRING = { stiffness: 160, damping: 18, mass: 0.6 }

/** Tilts its children toward the mouse in CSS 3D. Touch is left alone so scrubbing a chart never rocks the card. */
export function TiltPanel({ children, maxTilt = 9 }: { children: React.ReactNode; maxTilt?: number }) {
  const reduceMotion = useReducedMotion()
  const rotateX = useSpring(0, SPRING)
  const rotateY = useSpring(0, SPRING)
  const glareX = useMotionValue(50)
  const glareY = useMotionValue(50)
  const glareOpacity = useSpring(0, SPRING)
  const glare = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, oklch(1 0 0 / 0.09), transparent 55%)`

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduceMotion || e.pointerType !== 'mouse') return
    const rect = e.currentTarget.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    rotateY.set((px - 0.5) * maxTilt * 2)
    rotateX.set(-(py - 0.5) * maxTilt * 2)
    glareX.set(px * 100)
    glareY.set(py * 100)
    glareOpacity.set(1)
  }

  function handleLeave() {
    rotateX.set(0)
    rotateY.set(0)
    glareOpacity.set(0)
  }

  return (
    <div className="flex flex-1 flex-col [perspective:1100px]" onPointerMove={handleMove} onPointerLeave={handleLeave}>
      <motion.div
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative flex flex-1 flex-col bg-background will-change-transform"
      >
        <div className="flex flex-1 flex-col [transform:translateZ(12px)]">{children}</div>
        <motion.div
          aria-hidden="true"
          style={{ background: glare, opacity: glareOpacity }}
          className="pointer-events-none absolute inset-0 [transform:translateZ(13px)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 border border-dashed border-border [transform:translateZ(-10px)]"
        />
      </motion.div>
    </div>
  )
}
