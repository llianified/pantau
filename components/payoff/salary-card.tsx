import { Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { formatIDR } from '@/lib/format'
import type { Payoff } from '@/lib/payoff-types'

export function SalaryCard({ payoff }: { payoff: Payoff }) {
  const pct = Math.round(payoff.salaryShare * 100)
  const { allowed, fromNet, running } = payoff.salaryToday
  const surplus = payoff.isPlus ? -payoff.remaining : 0
  const baselineDate = new Date(payoff.baseline.at).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Jakarta',
  })

  return (
    <section
      aria-labelledby="salary-title"
      className="frame @container flex flex-1 flex-col gap-4 bg-foreground p-4 text-background [--frame-color:var(--success)] sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <h2 id="salary-title" className="font-bold">
          <span aria-hidden="true">$ </span>gaji --hari-ini
        </h2>
        {allowed > 0 ? <Tag tone="success">boleh diambil</Tag> : <Tag tone="warning">belum ada</Tag>}
      </div>

      <div className="flex flex-1 flex-col justify-center gap-1.5">
        <p className="text-5xl font-bold tracking-tighter tabular-nums @md:text-6xl">
          <AnimatedNumber value={allowed} delta="right" deltaTone={false} />
        </p>
        <p className="text-xs opacity-70 text-pretty @md:text-sm">
          {'# '}
          {fromNet > 0
            ? `${pct}% dari margin bersih kemarin (${formatIDR(fromNet)}). Ambil ini saja, jangan lebih.`
            : 'Belum ada margin kemarin yang dihitung sejak titik awal. Gaji pertama bisa diambil besok.'}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <dl className="flex flex-col gap-1.5">
          <Stat
            layout="row"
            label="Berjalan hari ini"
            value={<AnimatedNumber value={running} delta="left" deltaTone={false} />}
          />
          <Stat
            layout="row"
            label={`Total sejak ${baselineDate}`}
            value={<AnimatedNumber value={payoff.since.salary} delta="left" deltaTone={false} />}
          />
          <Stat
            layout="row"
            label="Kira-kira / bulan"
            value={<AnimatedNumber value={payoff.projection.salaryPerMonth} />}
          />
        </dl>

        {surplus > 0 && (
          <p className="border border-current p-2.5 text-xs font-bold text-pretty">
            [+] Posisi sudah plus. Kelebihan {formatIDR(surplus)} juga aman diambil.
          </p>
        )}
      </div>
    </section>
  )
}
