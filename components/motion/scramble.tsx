'use client'

import { useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'

const STEP_MS = 40
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const NUMERALS = '0123456789'
// The first part of the run is pure noise before characters start locking in from the left.
const NOISE_SHARE = 0.25

/** Progress from 0 to 1 of a one-off scramble; always 1 when inactive or when motion is reduced. */
export function useScramble(active: boolean, duration = 750) {
  const reduceMotion = useReducedMotion()
  const enabled = active && !reduceMotion
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    if (!enabled) return
    const start = performance.now()
    const timer = window.setInterval(() => {
      const next = Math.min(1, (performance.now() - start) / duration)
      setProgress(next)
      if (next === 1) window.clearInterval(timer)
    }, STEP_MS)
    return () => window.clearInterval(timer)
  }, [enabled, duration])

  return enabled ? progress : 1
}

function noise(index: number, tick: number) {
  let h = Math.imul(index ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(tick + 0x632be59b, 0xc2b2ae35)
  h ^= h >>> 15
  return h >>> 0
}

/** Letters and digits churn and lock in left to right; punctuation keeps its place so the shape stays readable. */
export function scramble(text: string, progress: number, salt = 0) {
  if (progress >= 1) return text
  const revealed = Math.floor(text.length * Math.max(0, (progress - NOISE_SHARE) / (1 - NOISE_SHARE)))
  const tick = Math.floor(progress * 1000)
  let out = text.slice(0, revealed)
  for (let index = revealed; index < text.length; index++) {
    const char = text[index]
    const pool = /\d/.test(char) ? NUMERALS : /[a-z]/i.test(char) ? LETTERS : null
    out += pool ? pool[noise(index + salt * 97, tick) % pool.length] : char
  }
  return out
}

export function Scrambled({ text, progress, salt }: { text: string; progress: number; salt?: number }) {
  if (progress >= 1) return text
  return (
    <>
      <span aria-hidden="true">{scramble(text, progress, salt)}</span>
      <span className="sr-only">{text}</span>
    </>
  )
}
