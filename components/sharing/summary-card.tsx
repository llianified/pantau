import { Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { formatDay, formatIDR } from '@/lib/format'
import type { ProfitSharing } from '@/lib/profit-sharing-types'

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

function transferState(unpaid: number) {
  if (unpaid > 0) return { label: 'Sisa belum ditransfer ke teman', tag: <Tag tone="warning">belum lunas</Tag> }
  if (unpaid < 0) return { label: 'Kelebihan transfer ke teman', tag: <Tag tone="info">lebih bayar</Tag> }
  return { label: 'Sisa belum ditransfer ke teman', tag: <Tag tone="success">lunas</Tag> }
}

export function SummaryCard({ sharing }: { sharing: ProfitSharing }) {
  const { totals } = sharing
  const friends = sharing.partners.filter((partner) => !partner.manager)
  const friendsShare = sum(friends.map((partner) => partner.share))
  const friendsThisWeek = sum(friends.map((partner) => partner.thisWeek))
  const since = formatDay(sharing.startDate, { day: 'numeric', month: 'short' })
  const loss = totals.profit < 0
  const state = transferState(totals.unpaid)

  return (
    <section
      aria-labelledby="sharing-summary-title"
      className="@container flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-foreground p-4 text-background sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <h2 id="sharing-summary-title" className="font-bold">
          <span aria-hidden="true">$ </span>sisa --teman
        </h2>
        {loss ? <Tag tone="warning">masih rugi</Tag> : state.tag}
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-xs font-bold opacity-70 @md:text-sm">{state.label}</p>
        <p className="text-4xl font-bold tracking-tight tabular-nums @md:text-5xl">
          <AnimatedNumber value={Math.abs(totals.unpaid)} delta="right" deltaTone={false} />
        </p>
        <p className="text-xs opacity-70 text-pretty @md:text-sm">
          {'# '}
          {totals.unpaid > 0 && friendsThisWeek > 0
            ? `Termasuk ${formatIDR(friendsThisWeek)} dari minggu berjalan, yang masih bisa naik/turun sampai Senin 00.00 WIB.`
            : totals.unpaid > 0
              ? 'Semua dari minggu yang sudah selesai.'
              : totals.unpaid < 0
                ? 'Transfer sudah melebihi bagian; selisihnya terpotong dari bagian berikutnya.'
                : 'Semua bagian teman sudah ditransfer.'}
        </p>
      </div>

      <dl className="flex flex-col gap-1.5">
        <Stat layout="row" label={`Bagian teman sejak ${since}`} value={<AnimatedNumber value={friendsShare} delta="left" deltaTone={false} />} />
        <Stat
          layout="row"
          label="Sudah ditransfer"
          value={
            <>
              {'− '}
              <AnimatedNumber value={totals.paid} delta="left" deltaTone={false} />
            </>
          }
        />
        <Stat
          layout="row"
          label={totals.unpaid < 0 ? '= Lebih ditransfer' : '= Sisa'}
          value={<AnimatedNumber value={Math.abs(totals.unpaid)} delta="left" deltaTone={false} />}
        />
      </dl>

      <div className="flex flex-col gap-1.5 border-t border-dashed border-background/30 pt-3">
        <p className="text-[11px] opacity-70 @md:text-xs">
          {'# '}
          {loss
            ? `Profit gabungan masih ${formatIDR(totals.profit)}; dibagi setelah tertutup untung berikutnya.`
            : `Profit gabungan Ping + Nokosly sejak ${since}, realtime.`}
        </p>
        <dl className="flex flex-col gap-1.5">
          <Stat layout="row" label="Dari Ping" value={<AnimatedNumber value={totals.ping} delta="left" deltaTone={false} />} />
          <Stat layout="row" label="Dari Nokosly" value={<AnimatedNumber value={totals.nokosly} delta="left" deltaTone={false} />} />
          <Stat layout="row" label="Total profit" value={<AnimatedNumber value={totals.profit} delta="left" deltaTone={false} />} />
          <Stat
            layout="row"
            label="Minggu berjalan"
            value={<AnimatedNumber value={totals.thisWeek} delta="left" deltaTone={false} />}
          />
        </dl>
      </div>

      <details className="group text-[11px] @md:text-xs">
        <summary className="cursor-pointer list-none font-bold opacity-80 outline-offset-2 hover:opacity-100 [&::-webkit-details-marker]:hidden">
          <span aria-hidden="true" className="mr-1.5 inline-block transition-transform group-open:rotate-90">
            {'>'}
          </span>
          cara hitung
        </summary>
        <ul className="mt-2 flex flex-col gap-1.5 opacity-70">
          {sharing.notes.map((note) => (
            <li key={note} className="text-pretty">
              {'# '}
              {note}
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
