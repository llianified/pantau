'use client'

import { motion } from 'motion/react'
import { Panel, Row, Stat } from '@/components/dashboard/panel'
import { SYNC } from '@/components/orders/touch'
import { AnimatedNumber, type NumberFormat } from '@/components/motion/animated-number'
import { useIsPartner } from '@/components/viewer-context'
import { formatDateTime, formatPercent } from '@/lib/format'
import type { Payoff } from '@/lib/payoff-types'

// The delta sits over the dotted leader, so it needs the panel background to mask the dots behind it.
function RowValue({ value, format = 'idr', masked }: { value: number; format?: NumberFormat; masked?: boolean }) {
  return <AnimatedNumber value={value} format={format} delta="left" deltaClassName="bg-background px-1" masked={masked} />
}

/** A partner sees order counts and the split rule; margins, salary and the payoff share are blanked by payoffForViewer. */
export function FlowCard({ payoff }: { payoff: Payoff }) {
  const partner = useIsPartner()
  const { since, salaryShare, baseline } = payoff
  const pct = Math.round(salaryShare * 100)

  return (
    <Panel
      id="flow-title"
      title="Pergerakan sejak titik awal"
      className="flex-1"
      action={<span className="text-[11px] text-muted-foreground tabular-nums">{formatDateTime(baseline.at)} WIB</span>}
    >
      <div className="flex flex-col">
        <Row
          source="ping"
          label={
            <>
              margin ping · <AnimatedNumber value={since.pingOrders} format="count" /> order
            </>
          }
          value={<RowValue value={since.pingMargin} format="idr-signed" masked={partner} />}
        />
        <Row
          source="nokosly"
          label={
            <>
              margin nokosly · <AnimatedNumber value={since.nokoslyOrders} format="count" /> order
            </>
          }
          value={<RowValue value={since.nokoslyMargin} format="idr-signed" masked={partner} />}
        />
        <Row label="bonus ping" value={<RowValue value={-since.pingBonus} format="idr-signed" masked={partner} />} />
        <Row label="bonus nokosly" value={<RowValue value={-since.nokoslyBonus} format="idr-signed" masked={partner} />} />
        <Row label="topup ping" value={<RowValue value={since.pingTopup} format="idr-signed" masked={partner} />} />
        <Row label="topup nokosly" value={<RowValue value={since.nokoslyTopup} format="idr-signed" masked={partner} />} />
        <Row
          label="= margin bersih"
          value={<RowValue value={since.netMargin} format="idr-signed" masked={partner} />}
          total
        />
      </div>

      <div className="flex flex-col gap-2">
        <div
          role="img"
          aria-label={`Margin bersih dibagi ${pct}% gaji dan ${100 - pct}% pelunasan`}
          className="flex h-6 text-[11px] leading-none font-bold"
        >
          <motion.span
            className="flex shrink-0 items-center overflow-hidden whitespace-nowrap bg-foreground px-2 text-background"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={SYNC}
          >
            gaji {pct}%
          </motion.span>
          <span className="flex flex-1 items-center justify-end truncate border border-l-0 border-foreground px-2">
            pelunasan {100 - pct}%
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-2">
          <Stat label="→ gaji" value={<AnimatedNumber value={since.salary} delta="right" masked={partner} />} />
          <Stat label="→ pelunasan" value={<AnimatedNumber value={since.payoff} delta="right" masked={partner} />} />
        </dl>
      </div>

      <p className="mt-auto text-[11px] text-muted-foreground text-pretty">
        # bonus (termasuk adjustment saldo user) mengurangi margin; topup adalah kode unik yang dibayar user dikurangi fee
        gateway{since.topupFeeEstimated && `, fee cashi yang tidak tercatat diestimasi ${formatPercent(payoff.cashiFeeRate * 100)}`}.
        Margin bersih dibagi {pct}% gaji pengelola, {100 - pct}% pelunasan defisit.
      </p>
    </Panel>
  )
}
