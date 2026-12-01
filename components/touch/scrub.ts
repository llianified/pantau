'use client'

import { useRef, useState } from 'react'
import { haptic } from '@/components/orders/touch'

/**
 * Picks a bar out of `count` equal columns under the pointer. A finger can drag across the chart and feel a tick on each
 * bar; the pick stays after lifting so it can be read, and a tap on the same bar lets go. A mouse picks on hover.
 */
export function useScrub(count: number) {
  const ref = useRef<HTMLDivElement>(null)
  const current = useRef<number | null>(null)
  const pressed = useRef<{ start: number | null } | null>(null)
  const [index, setIndex] = useState<number | null>(null)

  function set(next: number | null) {
    if (next === current.current) return
    if (next !== null) haptic(4)
    current.current = next
    setIndex(next)
  }

  function at(clientX: number) {
    const box = ref.current?.getBoundingClientRect()
    if (!box || box.width === 0) return null
    return Math.min(count - 1, Math.max(0, Math.floor(((clientX - box.left) / box.width) * count)))
  }

  const bind = {
    ref,
    'data-no-swipe': '',
    style: { touchAction: 'pan-y' } as React.CSSProperties,
    onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
      if (event.pointerType === 'mouse') return
      pressed.current = { start: current.current }
      set(at(event.clientX))
    },
    onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
      if (event.pointerType === 'mouse' || pressed.current) set(at(event.clientX))
    },
    onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
      const press = pressed.current
      pressed.current = null
      // Lifting on the bar that was already picked is a tap to let go.
      if (press && press.start !== null && press.start === at(event.clientX)) set(null)
    },
    onPointerCancel() {
      pressed.current = null
    },
    onPointerLeave(event: React.PointerEvent<HTMLDivElement>) {
      if (event.pointerType === 'mouse') set(null)
    },
  }

  return { index, bind, clear: () => set(null) }
}
