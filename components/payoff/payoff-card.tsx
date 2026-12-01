'use client'

import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { useId, useState } from 'react'
import { Panel, Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { secretText } from '@/components/motion/secret'
import { haptic, SNAP_SPRING } from '@/components/orders/touch'
import { ScrubReadout } from '@/components/touch/scrub-parts'
import { useIsPartner } from '@/components/viewer-context'
import { formatDay, formatIDR } from '@/lib/format'
import type { Payoff } from '@/lib/payoff-types'
import { cn } from '@/lib/utils'

const SEGMENTS = 32

const shortDay = (iso: string) => formatDay(iso, { day: 'numeric', month: 'short' })

export function PayoffCard({ payoff }: { payoff: Payoff }) {
  const { remaining, isPlus, progress, baseline, since, projection, milestones } = payoff
  const reduceMotion = useReducedMotion()
  // A partner's payoff carries no amounts: progress, reached targets and dates stay, the rupiah show masked.
  const partner = useIsPartner()
  const idr = (value: number) => (partner ? secretText() : formatIDR(value))
  const pct = Math.round(progress * 1000) / 10
  const filled = Math.min(SEGMENTS, Math.max(0, Math.floor((pct / 100) * SEGMENTS)))
  const uid = useId()
  const [picked, setPicked] = useState<number | null>(null)
  const pickedMilestone = milestones.find((m) => m.share === picked)

  function pick(milestone: number) {
    haptic(picked === milestone ? 5 : 6)
    setPicked(picked === milestone ? null : milestone)
  }

  return (
    <Panel
      id="payoff-title"
      title="Pelunasan defisit"
      className="flex-1"
      bodyClassName="justify-between gap-5"
      action={<Tag tone={isPlus ? 'success' : 'danger'}>{isPlus ? 'plus · aman tarik profit' : 'tahan profit'}</Tag>}
    >
      <div className="flex flex-col gap-1">
        <p className="text-xs text-muted-foreground">{isPlus ? 'Posisi bersih' : 'Sisa defisit'}</p>
        <p className="text-3xl font-bold tracking-tight tabular-nums @md:text-4xl">
          <AnimatedNumber
            key={isPlus ? 'plus' : 'deficit'}
            value={isPlus ? -remaining : remaining}
            format={isPlus ? 'idr-signed' : 'idr'}
            delta="right"
            masked={partner}
          />
        </p>
        <p className="text-xs text-muted-foreground tabular-nums text-pretty @md:text-sm">
          terbayar <AnimatedNumber value={Math.max(0, since.payoff)} className="text-foreground" masked={partner} /> /{' '}
          <AnimatedNumber value={baseline.deficit} masked={partner} />
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <div
            className="flex h-5 flex-1 gap-0.5 border border-foreground p-0.5"
            role="progressbar"
            aria-label="Progres pelunasan"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            {Array.from({ length: SEGMENTS }, (_, i) => {
              const isFilled = i < filled
              const isNext = i === filled && !reduceMotion
              return (
                <motion.span
                  key={i}
                  aria-hidden="true"
                  className="flex-1 bg-foreground"
                  initial={{ opacity: 0.1 }}
                  animate={{ opacity: isFilled ? 1 : isNext ? [0.1, 0.6, 0.1] : 0.1 }}
                  transition={
                    isNext
                      ? { duration: 1.2, repeat: Infinity, ease: 'easeInOut' }
                      : { duration: 0.25, delay: isFilled ? 0.2 + i * 0.025 : 0 }
                  }
                />
              )
            })}
          </div>
          <span className="w-14 shrink-0 text-right text-sm font-bold tabular-nums">
            <AnimatedNumber value={pct} format="percent" />
          </span>
        </div>

        <LayoutGroup id={`${uid}-milestones`}>
        <ol className="-mx-1.5 grid grid-cols-4 gap-1 text-[11px]">
          {milestones.map(({ share: m, reached, eta }) => {
            return (
              <li key={m}>
                <motion.button
                  type="button"
                  aria-pressed={picked === m}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => pick(m)}
                  className={cn(
                    'relative isolate flex w-full flex-col gap-0.5 px-1.5 py-1 text-left lowercase select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground pointer-coarse:py-2',
                    m === 1 && 'items-end text-right',
                  )}
                >
                  {picked === m && (
                    <motion.span
                      layoutId="milestone"
                      aria-hidden="true"
                      className="absolute inset-0 -z-10 border border-dashed border-foreground bg-secondary"
                      transition={SNAP_SPRING}
                    />
                  )}
                  <span className="font-bold">
                    <span aria-hidden="true">{reached ? '[x] ' : '[ ] '}</span>
                    {m * 100}%
                  </span>
                  <span className={cn('tabular-nums', reached ? 'text-success' : 'text-muted-foreground')}>
                    {reached ? 'tercapai' : eta === null ? '—' : `~${shortDay(eta)}`}
                  </span>
                </motion.button>
              </li>
            )
          })}
        </ol>
        </LayoutGroup>

        <p className="flex">
          <ScrubReadout hint="ketuk target untuk rincian" align="start">
            {pickedMilestone && (
              <>
                <span className="font-bold text-foreground">target {pickedMilestone.share * 100}%</span>
                <span className="text-foreground">{idr(pickedMilestone.target)}</span>
                {!pickedMilestone.reached ? (
                  <span>kurang {idr(pickedMilestone.short)}</span>
                ) : (
                  <span className="text-success">sudah lewat</span>
                )}
              </>
            )}
          </ScrubReadout>
        </p>
      </div>

      <dl className="grid grid-cols-3 gap-2">
        <Stat label="Estimasi plus" value={isPlus ? 'sudah' : projection.eta ? shortDay(projection.eta) : '—'} />
        <Stat label="Sisa hari" value={projection.daysLeft === null ? '—' : `${projection.daysLeft} hari`} />
        <Stat label="Lunas / hari" value={<AnimatedNumber value={projection.payoffPerDay} masked={partner} />} />
      </dl>
    </Panel>
  )
}
