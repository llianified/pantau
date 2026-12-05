'use client'

import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { useId, useState } from 'react'
import { Panel, Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { Secret } from '@/components/motion/secret'
import { haptic, SNAP_SPRING, SYNC } from '@/components/orders/touch'
import { ScrubReadout } from '@/components/touch/scrub-parts'
import { useIsPartner } from '@/components/viewer-context'
import { addDays, formatDateTime, formatDay, formatIDR } from '@/lib/format'
import type { Payoff } from '@/lib/payoff-types'
import { cn } from '@/lib/utils'

const MILESTONES = [0.25, 0.5, 0.75, 1]
const SEGMENTS = 32

const shortDay = (iso: string) => formatDay(iso, { day: 'numeric', month: 'short' })

export function PayoffCard({ payoff }: { payoff: Payoff }) {
  const { remaining, isPlus, progress, baseline, paid, reconciled, projection, today } = payoff
  const partner = useIsPartner()
  const reduceMotion = useReducedMotion()
  const pct = Math.round(progress * 1000) / 10
  const filled = Math.min(SEGMENTS, Math.max(0, Math.floor((pct / 100) * SEGMENTS)))
  const uid = useId()
  const [picked, setPicked] = useState<number | null>(null)
  const pickedTarget = picked !== null ? picked * baseline.deficit : 0
  const pickedShort = Math.max(0, pickedTarget - paid)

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
      action={<Tag tone={isPlus ? 'success' : 'danger'}>{isPlus ? 'sudah plus' : 'masih minus'}</Tag>}
    >
      <div className="flex flex-col gap-1">
        <p className="text-xs text-muted-foreground">{isPlus ? 'Posisi bersih' : 'Sisa defisit'}</p>
        <p className="font-sans text-3xl font-bold tracking-tight tabular-nums @md:text-4xl">
          <AnimatedNumber
            key={isPlus ? 'plus' : 'deficit'}
            value={isPlus ? -remaining : remaining}
            format={isPlus ? 'idr-signed' : 'idr'}
            delta="right"
            masked={partner}
          />
        </p>
        <p className="text-xs text-muted-foreground tabular-nums text-pretty @md:text-sm">
          {partner ? (
            '# nominal defisit hanya terlihat oleh pengelola.'
          ) : (
            <>
              terbayar <AnimatedNumber value={Math.max(0, paid)} className="text-foreground" /> /{' '}
              <AnimatedNumber value={baseline.deficit} />
            </>
          )}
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
                      : SYNC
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
          {MILESTONES.map((m) => {
            const target = m * baseline.deficit
            // A partner gets no amounts, so the progress alone decides; it is paid / baseline deficit for the owner too.
            const reached = partner ? progress >= m : paid >= target
            const days =
              reached || projection.payoffPerDay <= 0 ? null : Math.ceil((target - paid) / projection.payoffPerDay)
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
                    {reached ? (
                      'tercapai'
                    ) : partner ? (
                      <Secret />
                    ) : days === null ? (
                      '—'
                    ) : (
                      `± ${shortDay(addDays(today, days))}`
                    )}
                  </span>
                </motion.button>
              </li>
            )
          })}
        </ol>
        </LayoutGroup>

        <p className="flex">
          <ScrubReadout hint="ketuk target untuk rincian" align="start">
            {picked !== null && (
              <>
                <span className="font-bold text-foreground">target {picked * 100}%</span>
                {partner ? (
                  progress >= picked ? (
                    <span className="text-success">sudah lewat</span>
                  ) : (
                    <span>belum tercapai</span>
                  )
                ) : (
                  <>
                    <span className="text-foreground">{formatIDR(pickedTarget)}</span>
                    {pickedShort > 0 ? (
                      <span>kurang {formatIDR(pickedShort)}</span>
                    ) : (
                      <span className="text-success">sudah lewat</span>
                    )}
                  </>
                )}
              </>
            )}
          </ScrubReadout>
        </p>
      </div>

      <dl className="grid grid-cols-3 gap-2">
        <Stat
          label="Perkiraan plus"
          value={isPlus ? 'sudah' : partner ? <Secret /> : projection.eta ? shortDay(projection.eta) : '—'}
        />
        <Stat
          label="Sisa hari"
          value={partner && !isPlus ? <Secret /> : projection.daysLeft === null ? '—' : `${projection.daysLeft} hari`}
        />
        <Stat label="Cicilan/hari" value={<AnimatedNumber value={projection.payoffPerDay} masked={partner} />} />
      </dl>

      {reconciled && (
        <p className="text-[11px] leading-snug text-muted-foreground text-pretty">
          {partner
            ? `# mengikuti cek kas ${formatDateTime(reconciled.at)} WIB.`
            : `# mengikuti cek kas ${formatDateTime(reconciled.at)} WIB: defisit ${formatIDR(reconciled.correction, { sign: true })} dibanding hitungan aturan gaji.`}
        </p>
      )}
    </Panel>
  )
}
