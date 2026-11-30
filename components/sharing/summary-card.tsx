import { Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { formatDay, formatIDR } from '@/lib/format'
import type { ProfitSharing } from '@/lib/profit-sharing-types'

export function SummaryCard({ sharing }: { sharing: ProfitSharing }) {
  const { totals } = sharing
  const loss = totals.profit < 0

  return (
    <section
      aria-labelledby="sharing-summary-title"
      className="@container flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-foreground p-4 text-background sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <h2 id="sharing-summary-title" className="font-bold">
          <span aria-hidden="true">$ </span>untung --dibagi
        </h2>
        {loss ? <Tag tone="warning">masih rugi</Tag> : <Tag tone="success">{sharing.completedWeeks} minggu</Tag>}
      </div>

      <div className="flex flex-1 flex-col justify-center gap-1.5">
        <p className="text-4xl font-bold tracking-tight tabular-nums @md:text-5xl">
          <AnimatedNumber value={totals.shared} delta="right" deltaTone={false} />
        </p>
        <p className="text-xs opacity-70 text-pretty @md:text-sm">
          {'# '}
          {loss
            ? `Profit kumulatif masih ${formatIDR(totals.profit)}. Dibagi setelah tertutup untung minggu berikutnya.`
            : `Profit bersih Ping + Nokosly sejak minggu ${formatDay(sharing.startDate, { day: 'numeric', month: 'short' })}, minggu penuh saja.`}
        </p>
      </div>

      <dl className="flex flex-col gap-1.5">
        <Stat layout="row" label="Profit dari Ping" value={<AnimatedNumber value={totals.ping} delta="left" deltaTone={false} />} />
        <Stat
          layout="row"
          label="Profit dari Nokosly"
          value={<AnimatedNumber value={totals.nokosly} delta="left" deltaTone={false} />}
        />
      </dl>

      <dl className="flex flex-col gap-1.5 border-t border-dashed border-background/30 pt-3">
        <Stat layout="row" label="Sudah ditransfer" value={<AnimatedNumber value={totals.paid} delta="left" deltaTone={false} />} />
        <Stat
          layout="row"
          label={totals.unpaid < 0 ? 'Lebih ditransfer' : 'Belum ditransfer'}
          value={<AnimatedNumber value={Math.abs(totals.unpaid)} delta="left" deltaTone={false} />}
        />
        <Stat
          layout="row"
          label="Minggu ini (estimasi)"
          value={<AnimatedNumber value={totals.thisWeek} delta="left" deltaTone={false} />}
        />
      </dl>

      <ul className="flex flex-col gap-1 text-[11px] opacity-70">
        {sharing.notes.map((note) => (
          <li key={note} className="text-pretty">
            {'# '}
            {note}
          </li>
        ))}
      </ul>
    </section>
  )
}
