import { Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { CapitalMeter } from '@/components/sharing/capital-meter'
import { formatDateTime, formatDay, formatIDR, formatUSD } from '@/lib/format'
import type { ProfitSharing } from '@/lib/profit-sharing-types'
import { capitalRatio, capitalState } from '@/lib/sharing-capital'

const pct = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })

function transferState(unpaid: number) {
  if (unpaid > 0) return { label: 'Sisa belum ditransfer ke teman', tag: <Tag tone="warning">belum lunas</Tag> }
  if (unpaid < 0) return { label: 'Kelebihan transfer ke teman', tag: <Tag tone="info">lebih bayar</Tag> }
  return { label: 'Sisa belum ditransfer ke teman', tag: <Tag tone="success">lunas</Tag> }
}

export function SummaryCard({ sharing }: { sharing: ProfitSharing }) {
  const { totals, profit } = sharing
  const since = formatDay(sharing.startDate, { day: 'numeric', month: 'short' })
  const loss = profit.total < 0
  const state = transferState(totals.unpaid)

  const { capital } = sharing
  const ratio = capital ? capitalRatio(capital) : null
  const capitalLevel = ratio === null ? null : capitalState(ratio)
  const funded = sharing.partners.filter((partner) => partner.capitalUsd !== null && partner.capitalLeftUsd !== null)
  const friendsCapital = funded.reduce((total, partner) => total + (partner.capitalUsd ?? 0), 0)
  const friendsCapitalLeft = funded.reduce((total, partner) => total + (partner.capitalLeftUsd ?? 0), 0)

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
          {totals.unpaid > 0 && totals.thisWeek > 0
            ? `Termasuk ${formatIDR(totals.thisWeek)} dari minggu berjalan, yang masih bisa naik/turun sampai Senin 00.00 WIB.`
            : totals.unpaid > 0
              ? 'Semua dari minggu yang sudah selesai.'
              : totals.unpaid < 0
                ? 'Transfer sudah melebihi bagian; selisihnya terpotong dari bagian berikutnya.'
                : 'Semua bagian teman sudah ditransfer.'}
        </p>
      </div>

      {ratio !== null && (capitalLevel === 'menipis' || capitalLevel === 'habis') && (
        <p role="status" className="border border-current px-2.5 py-2 text-xs font-bold text-pretty @md:text-sm">
          <span aria-hidden="true">[!] </span>
          {capitalLevel === 'habis'
            ? 'Modal di provider habis. Order tidak bisa diproses dan profit berhenti bertambah sampai provider di-top up.'
            : `Modal di provider tinggal ${Math.round(ratio * 100)}%. Top up provider sebelum habis supaya order tetap jalan.`}
        </p>
      )}

      <dl className="flex flex-col gap-1.5">
        <Stat
          layout="row"
          label={`Profit gabungan sejak ${since}`}
          value={<AnimatedNumber value={profit.total} delta="left" deltaTone={false} />}
        />
        <Stat layout="row" label="× Porsi teman" value={`${pct.format(totals.sharePercent)}%`} />
        <Stat layout="row" label="= Bagian teman" value={<AnimatedNumber value={totals.share} delta="left" deltaTone={false} />} />
        <Stat
          layout="row"
          label="− Sudah ditransfer"
          value={<AnimatedNumber value={totals.paid} delta="left" deltaTone={false} />}
        />
        <Stat
          layout="row"
          label={totals.unpaid < 0 ? '= Lebih ditransfer' : '= Sisa'}
          value={<AnimatedNumber value={Math.abs(totals.unpaid)} delta="left" deltaTone={false} />}
        />
      </dl>

      <div className="flex flex-col gap-1.5 border-t border-dashed border-background/30 pt-3">
        <p className="text-[11px] opacity-70 text-pretty @md:text-xs">
          {'# '}
          {loss
            ? `Profit gabungan masih ${formatIDR(profit.total)}; rugi tidak dibagi, jadi bagian teman menunggu tertutup untung berikutnya.`
            : 'Asal profit gabungan, realtime.'}
        </p>
        <dl className="flex flex-col gap-1.5">
          <Stat layout="row" label="Dari Ping" value={<AnimatedNumber value={profit.ping} delta="left" deltaTone={false} />} />
          <Stat
            layout="row"
            label="Dari Nokosly"
            value={<AnimatedNumber value={profit.nokosly} delta="left" deltaTone={false} />}
          />
          <Stat
            layout="row"
            label="Minggu berjalan"
            value={<AnimatedNumber value={profit.thisWeek} delta="left" deltaTone={false} />}
          />
        </dl>
      </div>

      {capital && ratio !== null && funded.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-dashed border-background/30 pt-3">
          <CapitalMeter label="Sisa modal teman di provider" leftUsd={friendsCapitalLeft} totalUsd={friendsCapital} ratio={ratio} />
          <p className="text-[11px] opacity-70 text-pretty @md:text-xs">
            {'# '}
            Saldo {capital.providers.join(' + ')} {formatUSD(capital.nowUsd)} dari modal awal gabungan {formatUSD(capital.startUsd)}, dicek{' '}
            {formatDateTime(capital.checkedAt)} WIB.
          </p>
        </div>
      )}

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
