import { Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { formatDay } from '@/lib/format'
import type { ProfitSharing } from '@/lib/profit-sharing-types'
import { cn } from '@/lib/utils'

export function SummaryCard({ sharing, className }: { sharing: ProfitSharing; className?: string }) {
  const { totals } = sharing
  const loss = totals.profit < 0
  const since = formatDay(sharing.startDate, { day: 'numeric', month: 'short' })

  return (
    <section
      aria-labelledby="sharing-summary-title"
      className={cn('@container flex flex-col gap-4 bg-foreground p-4 text-background sm:p-5', className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <h2 id="sharing-summary-title" className="font-bold">
          <span aria-hidden="true">$ </span>Untung kita
        </h2>
        {loss ? <Tag tone="warning">lagi rugi</Tag> : <Tag tone="success">sejak {since}</Tag>}
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-4xl font-bold tracking-tight tabular-nums @md:text-5xl">
          <AnimatedNumber value={totals.profit} delta="right" deltaTone={false} />
        </p>
        <p className="text-xs opacity-70 text-pretty @md:text-sm">
          {'# '}
          {loss
            ? 'Lagi rugi, jadi belum ada yang dibagi. Nanti dibagi lagi kalau sudah untung.'
            : `Uang jualan dikurangi modal, dari ${since} sampai detik ini. Naik sendiri tiap ada order selesai.`}
        </p>
      </div>

      <dl className="flex flex-col gap-1.5">
        <Stat layout="row" label="Dari Ping" value={<AnimatedNumber value={totals.ping} delta="left" deltaTone={false} />} />
        <Stat
          layout="row"
          label="+ Dari Nokosly"
          value={<AnimatedNumber value={totals.nokosly} delta="left" deltaTone={false} />}
        />
      </dl>
    </section>
  )
}
