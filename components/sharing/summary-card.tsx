import { Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { PoolMeter } from '@/components/sharing/pool-meter'
import { formatDateTime, formatDay, formatIDR, formatUSD } from '@/lib/format'
import type { ProfitSharing } from '@/lib/profit-sharing-types'
import { capitalSplit, poolRatio, poolState } from '@/lib/sharing-pool'

const pct = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })

function transferState(unpaid: number) {
  if (unpaid > 0) return { label: 'Belum ditransfer ke teman', tag: <Tag tone="warning">belum lunas</Tag> }
  if (unpaid < 0) return { label: 'Kelebihan transfer ke teman', tag: <Tag tone="info">lebih bayar</Tag> }
  return { label: 'Belum ditransfer ke teman', tag: <Tag tone="success">lunas</Tag> }
}

export function SummaryCard({ sharing }: { sharing: ProfitSharing }) {
  const { totals, profit, pool, capital } = sharing
  const since = formatDay(sharing.startDate, { day: 'numeric', month: 'short' })
  const source = sharing.sharedProviders.join(' + ')
  const loss = profit.total < 0
  const state = transferState(totals.unpaid)

  const ratio = pool ? poolRatio(pool) : null
  const poolLevel = ratio === null ? null : poolState(ratio)
  const funded = sharing.partners.filter((partner) => partner.capitalUsd !== null)
  const friendsCapital = funded.length > 0 ? funded.reduce((total, partner) => total + (partner.capitalUsd ?? 0), 0) : null
  const split = capital && friendsCapital !== null ? capitalSplit(capital, friendsCapital, totals.sharePercent / 100) : null

  return (
    <section
      aria-labelledby="sharing-summary-title"
      className="@container flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-foreground p-4 text-background sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <h2 id="sharing-summary-title" className="font-bold">
          <span aria-hidden="true">$ </span>transfer --teman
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

      {ratio !== null && (poolLevel === 'menipis' || poolLevel === 'habis') && (
        <p role="status" className="border border-current px-2.5 py-2 text-xs font-bold text-pretty @md:text-sm">
          <span aria-hidden="true">[!] </span>
          {poolLevel === 'habis'
            ? 'Saldo kerja di provider habis. Order tidak bisa diproses dan profit berhenti bertambah sampai provider di-top up.'
            : `Saldo kerja di provider tinggal ${Math.round(ratio * 100)}%. Top up sebelum habis supaya order tetap jalan.`}
        </p>
      )}

      {capital?.exhausted && (
        <p role="status" className="border border-current px-2.5 py-2 text-xs font-bold text-pretty @md:text-sm">
          <span aria-hidden="true">[i] </span>
          {`Modal bagi hasil ${formatUSD(capital.depositUsd)} sudah habis terpakai. Bagian teman tidak bertambah lagi; profit setelahnya milik pengelola sampai teman deposit lagi.`}
        </p>
      )}

      <dl className="flex flex-col gap-1.5">
        <Stat
          layout="row"
          label={capital ? `Profit dari modal ${formatUSD(capital.depositUsd)}` : `Profit ${source} sejak ${since}`}
          value={<AnimatedNumber value={profit.shared} delta="left" deltaTone={false} />}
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
          label={totals.unpaid < 0 ? '= Lebih ditransfer' : '= Belum ditransfer'}
          value={<AnimatedNumber value={Math.abs(totals.unpaid)} delta="left" deltaTone={false} />}
        />
      </dl>

      <div className="flex flex-col gap-1.5 border-t border-dashed border-background/30 pt-3">
        <p className="text-[11px] opacity-70 text-pretty @md:text-xs">
          {'# '}
          {loss
            ? `Profit ${source} masih ${formatIDR(profit.total)}; rugi tidak dibagi, jadi bagian teman menunggu tertutup untung berikutnya.`
            : `Asal profit ${source}, realtime. Order lewat provider lain tidak dibagi.`}
        </p>
        <dl className="flex flex-col gap-1.5">
          {capital && (
            <Stat
              layout="row"
              label={`Total profit ${source} sejak ${since}`}
              value={<AnimatedNumber value={profit.total} delta="left" deltaTone={false} />}
            />
          )}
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

      {capital && (
        <div className="flex flex-col gap-2 border-t border-dashed border-background/30 pt-3">
          <PoolMeter
            label="Sisa modal bagi hasil"
            nowUsd={capital.depositUsd - capital.usedUsd}
            startUsd={capital.depositUsd}
            ratio={(capital.depositUsd - capital.usedUsd) / capital.depositUsd}
          />
          {split && (
            <dl className="flex flex-col gap-1.5">
              <Stat
                layout="row"
                label="Uang teman terpakai"
                value={`${formatUSD(split.friends.usedUsd)} / ${formatUSD(split.friends.depositUsd)}`}
              />
              <Stat
                layout="row"
                label="Uang pengelola terpakai"
                value={`${formatUSD(split.manager.usedUsd)} / ${formatUSD(split.manager.depositUsd)}`}
              />
              {split.upcomingShare > 0 && (
                <Stat layout="row" label="Perkiraan bagian teman lagi" value={`± ${formatIDR(split.upcomingShare)}`} />
              )}
            </dl>
          )}
          <p className="text-[11px] opacity-70 text-pretty @md:text-xs">
            {'# '}
            {capital.exhausted
              ? `Modal ${formatUSD(capital.depositUsd)} sudah terpakai semua untuk order ${source} sejak ${since}. Top up setelahnya milik pengelola, jadi bagian teman tidak bertambah sampai ada deposit baru di admin Ping.`
              : `Tiap order ${source} dibayar dari modal campuran: ${pct.format(totals.sharePercent)}% uang teman, ${pct.format(100 - totals.sharePercent)}% uang pengelola. Jadi bagian teman ikut naik sampai seluruh ${formatUSD(capital.depositUsd)} terpakai (sisa ${formatUSD(capital.depositUsd - capital.usedUsd)}), lalu berhenti. Top up ke ${source} tidak menambah modal; modal hanya dari deposit yang dicatat di admin Ping.`}
          </p>
        </div>
      )}

      {pool && ratio !== null && (
        <div className="flex flex-col gap-2 border-t border-dashed border-background/30 pt-3">
          <PoolMeter
            label={`Saldo kerja ${pool.providers.join(' + ')}`}
            nowUsd={pool.nowUsd}
            startUsd={pool.startUsd}
            ratio={ratio}
          />
          <p className="text-[11px] opacity-70 text-pretty @md:text-xs">
            {'# '}
            {friendsCapital !== null && `Modal teman ${formatUSD(friendsCapital)} tetap, tidak ikut naik-turun. `}
            Saldo kerja turun saat order memakai saldo dan naik lagi saat provider di-top up. Dicek{' '}
            {formatDateTime(pool.checkedAt)} WIB.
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
