'use client'

import { motion } from 'motion/react'
import { Panel, Row, Stat } from '@/components/dashboard/panel'
import { ENTER_EASE } from '@/components/orders/touch'
import { AnimatedNumber, type NumberFormat } from '@/components/motion/animated-number'
import { secretText } from '@/components/motion/secret'
import { useIsPartner } from '@/components/viewer-context'
import { formatDateTime } from '@/lib/format'
import type { Payoff } from '@/lib/payoff-types'

// The delta sits over the dotted leader, so it needs the panel background to mask the dots behind it.
function RowValue({ value, format = 'idr' }: { value: number; format?: NumberFormat }) {
  const masked = useIsPartner()
  return <AnimatedNumber value={value} format={format} delta="left" deltaClassName="bg-background px-1" masked={masked} />
}

export function FlowCard({ payoff }: { payoff: Payoff }) {
  const { since, salaryShare, baseline } = payoff
  // A partner's payoff carries no margins and no salary share: amounts and the split show masked, the bar sits halfway.
  const partner = useIsPartner()
  const pct = Math.round(salaryShare * 100)
  const width = partner ? 50 : pct
  const salaryLabel = partner ? secretText('percent') : `${pct}%`
  const payoffLabel = partner ? secretText('percent') : `${100 - pct}%`
  const splitLabel = partner
    ? 'Margin bersih dibagi untuk gaji dan pelunasan'
    : `Margin bersih dibagi ${pct}% gaji dan ${100 - pct}% pelunasan`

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
          value={<RowValue value={since.pingMargin} format="idr-signed" />}
        />
        <Row
          source="nokosly"
          label={
            <>
              margin nokosly · <AnimatedNumber value={since.nokoslyOrders} format="count" /> order
            </>
          }
          value={<RowValue value={since.nokoslyMargin} format="idr-signed" />}
        />
        <Row label="bonus/adjustment ping" value={<RowValue value={-since.pingBonus} />} />
        <Row label="adjustment nokosly" value={<RowValue value={-since.nokoslyBonus} />} />
        <Row label="margin bersih" value={<RowValue value={since.netMargin} format="idr-signed" />} total />
      </div>

      <div className="flex flex-col gap-2">
        <div
          role="img"
          aria-label={splitLabel}
          className="flex h-6 text-[11px] leading-none font-bold"
        >
          <motion.span
            className="flex shrink-0 items-center overflow-hidden whitespace-nowrap bg-foreground px-2 text-background"
            initial={{ width: 0 }}
            animate={{ width: `${width}%` }}
            transition={{ duration: 0.9, delay: 0.25, ease: ENTER_EASE }}
          >
            gaji {salaryLabel}
          </motion.span>
          <span className="flex flex-1 items-center justify-end truncate border border-l-0 border-foreground px-2">
            pelunasan {payoffLabel}
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-2">
          <Stat label="→ gaji" value={<AnimatedNumber value={since.salary} delta="right" masked={partner} />} />
          <Stat label="→ pelunasan" value={<AnimatedNumber value={since.payoff} delta="right" masked={partner} />} />
        </dl>
      </div>

      <p className="mt-auto text-[11px] text-muted-foreground text-pretty"># bonus/adjustment saldo user mengurangi margin.</p>
    </Panel>
  )
}
