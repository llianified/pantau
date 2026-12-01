import { Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { CapitalMeter } from '@/components/sharing/capital-meter'
import { formatDateTime, formatDay, formatIDR, formatUSD } from '@/lib/format'
import type { ProfitSharing, SharingProfit } from '@/lib/profit-sharing-types'

const pct = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })

function transferState(unpaid: number) {
  if (unpaid > 0) return { label: 'Belum ditransfer ke teman', tag: <Tag tone="warning">belum lunas</Tag> }
  if (unpaid < 0) return { label: 'Kelebihan transfer ke teman', tag: <Tag tone="info">lebih bayar</Tag> }
  return { label: 'Belum ditransfer ke teman', tag: <Tag tone="success">lunas</Tag> }
}

/** One commission rate when every friend has the same one, so the summary can name it. */
function sharedRate(sharing: ProfitSharing) {
  const rates = new Set(sharing.partners.map((partner) => partner.returnPercent))
  return rates.size === 1 ? [...rates][0] : null
}

function OwnerProfit({ profit, source, since }: { profit: SharingProfit; source: string; since: string }) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-dashed border-background/30 pt-3">
      <p className="text-[11px] opacity-70 text-pretty @md:text-xs"># hanya terlihat oleh pengelola, tidak dikirim ke akun teman.</p>
      <dl className="flex flex-col gap-1.5">
        <Stat
          layout="row"
          label="Profit dari modal teman"
          value={<AnimatedNumber value={profit.capital} delta="left" deltaTone={false} />}
        />
        <Stat
          layout="row"
          label="− Komisi teman"
          value={<AnimatedNumber value={profit.capital - profit.managerNet} delta="left" deltaTone={false} />}
        />
        <Stat
          layout="row"
          label="= Untung Anda"
          value={<AnimatedNumber value={profit.managerNet} delta="left" deltaTone={false} />}
        />
        <Stat
          layout="row"
          label={`Total profit sejak ${since}`}
          value={<AnimatedNumber value={profit.total} delta="left" deltaTone={false} />}
        />
        <Stat layout="row" label="Dari Ping" value={<AnimatedNumber value={profit.ping} delta="left" deltaTone={false} />} />
        <Stat layout="row" label="Dari Nokosly" value={<AnimatedNumber value={profit.nokosly} delta="left" deltaTone={false} />} />
      </dl>
    </div>
  )
}

export function SummaryCard({ sharing }: { sharing: ProfitSharing }) {
  const { totals, capital, profit } = sharing
  const since = formatDay(sharing.startDate, { day: 'numeric', month: 'short' })
  const source = sharing.sharedProviders.join(' + ')
  const state = transferState(totals.unpaid)
  const rate = sharedRate(sharing)
  const funded = sharing.partners.filter((partner) => partner.depositUsd > 0)
  const active = funded.filter((partner) => partner.remainingUsd > 0)
  const deposits = funded.length
  const finished = deposits - active.length
  // Per friend, a payout already made only offsets their own projection, so this is what is owed now on the running deposits.
  const owedNow = totals.fullUnpaid - totals.restOwed

  return (
    <section
      aria-labelledby="sharing-summary-title"
      className="@container flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-foreground p-4 text-background sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <h2 id="sharing-summary-title" className="font-bold">
          <span aria-hidden="true">$ </span>transfer --teman
        </h2>
        {state.tag}
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-xs font-bold opacity-70 @md:text-sm">{state.label}</p>
        <p className="text-4xl font-bold tracking-tight tabular-nums @md:text-5xl">
          <AnimatedNumber value={Math.abs(totals.unpaid)} delta="right" deltaTone={false} />
        </p>
        <p className="text-xs opacity-70 text-pretty @md:text-sm">
          {'# '}
          {totals.unpaid > 0 && totals.unpaidThisWeek >= totals.unpaid
            ? `Semua dari minggu berjalan; naik tiap ada order ${source} yang memakai modal teman.`
            : totals.unpaid > 0 && totals.unpaidThisWeek > 0
            ? `Termasuk ${formatIDR(totals.unpaidThisWeek)} dari minggu berjalan; naik tiap ada order ${source} yang memakai modal teman.`
            : totals.unpaid > 0
              ? 'Semua dari minggu yang sudah selesai.'
              : totals.unpaid < 0
                ? 'Transfer sudah melebihi hak teman; selisihnya terpotong dari hak berikutnya.'
                : 'Semua hak teman sudah ditransfer.'}
        </p>
      </div>

      {capital.exhausted && (
        <p role="status" className="border border-current px-2.5 py-2 text-xs font-bold text-pretty @md:text-sm">
          <span aria-hidden="true">[i] </span>
          {`Modal teman ${formatUSD(capital.depositUsd)} sudah habis terpakai${capital.exhaustedAt ? ` (${formatDateTime(capital.exhaustedAt)} WIB)` : ''}. Hak teman sudah final: modal kembali + komisi. Order setelahnya memakai modal pengelola.`}
        </p>
      )}

      {sharing.orders.uncosted > 0 && (
        <p role="status" className="border border-current px-2.5 py-2 text-xs font-bold text-pretty @md:text-sm">
          <span aria-hidden="true">[!] </span>
          {`${sharing.orders.uncosted} order ${source} belum punya biaya provider atau kurs, jadi belum memakai modal teman. Angka di bawah bisa naik setelah biayanya tercatat.`}
        </p>
      )}

      <dl className="flex flex-col gap-1.5">
        <Stat
          layout="row"
          label={deposits > 1 ? `Modal terpakai (${deposits} deposit)` : 'Modal teman terpakai'}
          value={`${formatUSD(capital.usedUsd)} / ${formatUSD(capital.depositUsd)}`}
        />
        <Stat layout="row" label="Modal kembali" value={<AnimatedNumber value={totals.principal} delta="left" deltaTone={false} />} />
        <Stat
          layout="row"
          label={rate === null ? '+ Komisi' : `+ Komisi ${pct.format(rate)}%`}
          value={<AnimatedNumber value={totals.commission} delta="left" deltaTone={false} />}
        />
        {totals.held > 0 && (
          <Stat layout="row" label="+ Endapan" value={<AnimatedNumber value={totals.held} delta="left" deltaTone={false} />} />
        )}
        <Stat layout="row" label="= Hak teman" value={<AnimatedNumber value={totals.owed} delta="left" deltaTone={false} />} />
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

      {capital.depositUsd > 0 && (
        <div className="flex flex-col gap-2 border-t border-dashed border-background/30 pt-3">
          {capital.exhausted ? (
            <CapitalMeter label="Sisa modal teman" remainingUsd={0} depositUsd={capital.depositUsd} />
          ) : (
            <CapitalMeter
              label={active.length > 1 ? `Sisa modal ${active.length} deposit aktif` : 'Sisa modal deposit aktif'}
              remainingUsd={capital.remainingUsd}
              depositUsd={totals.activeDepositUsd}
            />
          )}
          {!capital.exhausted && (
            <dl className="flex flex-col gap-1.5">
              <Stat
                layout="row"
                label={`Sisa ${formatUSD(capital.remainingUsd)} + komisi${rate === null ? '' : ` ${pct.format(rate)}%`} saat habis`}
                value={`± ${formatIDR(totals.restOwed)}`}
              />
              <Stat
                layout="row"
                label={owedNow < 0 ? '− Lebih ditransfer' : '+ Belum ditransfer sekarang'}
                value={formatIDR(Math.abs(owedNow))}
              />
              <Stat layout="row" label="= Perlu ditransfer nanti" value={`± ${formatIDR(totals.fullUnpaid)}`} />
            </dl>
          )}
          <p className="text-[11px] opacity-70 text-pretty @md:text-xs">
            {'# '}
            {capital.exhausted
              ? `Modal sudah terpakai semua untuk order ${source} sejak ${since}.`
              : `Tiap deposit dihitung sekali: modal kembali + komisi${rate === null ? '' : ` ${pct.format(rate)}%`} dari nominal deposit itu. ${finished > 0 ? `${finished} deposit yang sudah habis tidak ikut lagi. ` : ''}Sisa ${formatUSD(capital.remainingUsd)} masih milik teman; perkiraan pakai kurs ${formatIDR(sharing.fxRate)}/USD.`}
          </p>
        </div>
      )}

      {profit && <OwnerProfit profit={profit} source={source} since={since} />}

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
