import { Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { secretText } from '@/components/motion/secret'
import { useIsPartner } from '@/components/viewer-context'
import { formatIDR } from '@/lib/format'
import type { Payoff } from '@/lib/payoff-types'

export function SalaryCard({ payoff }: { payoff: Payoff }) {
  // A partner's payoff carries no money and no salary share; those show masked, the status tags stay.
  const partner = useIsPartner()
  const pct = partner ? secretText('count') : Math.round(payoff.salaryShare * 100)
  const { allowed, fromNet, running, ready } = payoff.salaryToday
  const hasNet = partner ? ready : fromNet > 0
  const surplus = payoff.isPlus ? -payoff.remaining : 0
  const showSurplus = partner ? payoff.isPlus : surplus > 0
  const fromNetText = partner ? secretText() : formatIDR(fromNet)
  const baselineDate = new Date(payoff.baseline.at).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Jakarta',
  })

  return (
    <section
      aria-labelledby="salary-title"
      className="@container flex flex-1 flex-col gap-4 bg-foreground p-4 text-background sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <h2 id="salary-title" className="font-bold">
          <span aria-hidden="true">$ </span>gaji --hari-ini
        </h2>
        {ready ? <Tag tone="success">boleh diambil</Tag> : <Tag tone="warning">belum ada</Tag>}
      </div>

      <div className="flex flex-1 flex-col justify-center gap-1.5">
        <p className="text-4xl font-bold tracking-tight tabular-nums @md:text-5xl">
          <AnimatedNumber value={allowed} delta="right" deltaTone={false} masked={partner} />
        </p>
        <p className="text-xs opacity-70 text-pretty @md:text-sm">
          {'# '}
          {hasNet
            ? `${pct}% dari margin bersih kemarin (${fromNetText}). Ambil ini saja, jangan lebih.`
            : 'Belum ada margin kemarin yang dihitung sejak titik awal. Gaji pertama bisa diambil besok.'}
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
            label="Kira-kira / bulan"
            value={<AnimatedNumber value={payoff.projection.salaryPerMonth} masked={partner} />}
          />
        </dl>

        {showSurplus && (
          <p className="border border-current p-2.5 text-xs font-bold text-pretty">
            [+] Posisi sudah plus. Kelebihan {partner ? secretText() : formatIDR(surplus)} juga aman diambil.
          </p>
        )}
      </div>
    </section>
  )
}
