'use client'

import { Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { useIsPartner } from '@/components/viewer-context'
import { formatIDR } from '@/lib/format'
import type { Payoff } from '@/lib/payoff-types'

/** A partner sees the salary rule, not the amounts: payoffForViewer blanks them on the server, so they show masked. */
export function SalaryCard({ payoff }: { payoff: Payoff }) {
  const partner = useIsPartner()
  const pct = Math.round(payoff.salaryShare * 100)
  const { allowed, fromNet, running } = payoff.salaryToday
  const surplus = payoff.isPlus ? -payoff.remaining : 0
  const baselineDate = new Date(payoff.baseline.at).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Jakarta',
  })

  const note = partner
    ? `Gaji pengelola ${pct}% dari margin bersih kemarin; ${100 - pct}% sisanya masuk pelunasan. Nominalnya hanya terlihat oleh pengelola.`
    : fromNet > 0
      ? `Gaji pengelola: ${pct}% dari margin bersih kemarin (${formatIDR(fromNet)}); sisanya untuk pelunasan.`
      : 'Margin bersih kemarin belum ada atau minus, jadi hari ini belum ada gaji yang bisa ditarik.'

  return (
    <section
      aria-labelledby="salary-title"
      className="@container flex flex-1 flex-col gap-4 bg-foreground p-4 text-background sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <h2 id="salary-title" className="font-bold">
          <span aria-hidden="true">$ </span>gaji --hari-ini
        </h2>
        {partner ? (
          <Tag tone="info">{`aturan ${pct}/${100 - pct}`}</Tag>
        ) : allowed > 0 ? (
          <Tag tone="success">bisa ditarik</Tag>
        ) : (
          <Tag tone="warning">belum ada</Tag>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-center gap-1.5">
        <p className="font-sans text-4xl font-bold tracking-tight tabular-nums @md:text-5xl">
          <AnimatedNumber value={allowed} delta="right" deltaTone={false} masked={partner} />
        </p>
        <p className="text-xs opacity-70 text-pretty @md:text-sm">
          {'# '}
          {note}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <dl className="flex flex-col gap-1.5">
          <Stat
            layout="row"
            label="Berjalan hari ini"
            value={<AnimatedNumber value={running} delta="left" deltaTone={false} masked={partner} />}
          />
          <Stat
            layout="row"
            label={`Total sejak ${baselineDate}`}
            value={<AnimatedNumber value={payoff.since.salary} delta="left" deltaTone={false} masked={partner} />}
          />
          <Stat
            layout="row"
            label="Perkiraan/bulan"
            value={<AnimatedNumber value={payoff.projection.salaryPerMonth} masked={partner} />}
          />
        </dl>

        {payoff.isPlus && (partner || surplus > 0) && (
          <p className="border border-current p-2.5 text-xs font-bold text-pretty">
            {partner ? '[+] Posisi sudah plus.' : `[+] Posisi sudah plus. Surplus ${formatIDR(surplus)} juga bisa ditarik.`}
          </p>
        )}
      </div>
    </section>
  )
}
