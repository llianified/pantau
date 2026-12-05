import { Panel, Row } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import type { summarizeFinance } from '@/lib/finance-calc'
import type { FinancePeriod } from '@/lib/finance-types'
import { formatPercent } from '@/lib/format'
import { cn } from '@/lib/utils'

type Summary = ReturnType<typeof summarizeFinance>

const count = (value: number) => `${value.toLocaleString('id-ID')}x`

function Headline({ value, format = 'idr', note }: { value: number | null; format?: 'idr' | 'percent'; note: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="font-sans text-2xl font-bold tracking-tight tabular-nums">
        {value === null ? '—' : <AnimatedNumber value={value} format={format} />}
      </p>
      <p className="text-[11px] text-muted-foreground text-pretty @md:text-xs">{note}</p>
    </div>
  )
}

/** The `# ` note under a panel, from the parts that apply; nothing when none does. */
function Note({ parts }: { parts: (string | false)[] }) {
  const shown = parts.filter(Boolean)
  if (shown.length === 0) return null
  return <p className="mt-auto text-[11px] text-muted-foreground text-pretty">{`# ${shown.join(' · ')}`}</p>
}

/** A full-width bar split into parts; each part is a share of the bar's total. */
function SplitBar({ parts }: { parts: { value: number; className: string }[] }) {
  const total = parts.reduce((sum, part) => sum + Math.max(0, part.value), 0)
  return (
    <div aria-hidden="true" className="flex h-3 border border-foreground">
      {total > 0 &&
        parts.map((part, index) => (
          <span
            key={index}
            className={cn('h-full transition-[width] duration-700 ease-out', part.className)}
            style={{ width: `${(Math.max(0, part.value) / total) * 100}%` }}
          />
        ))}
    </div>
  )
}

export function Legend({ items }: { items: { label: string; className: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={cn('inline-block size-2.5 border border-foreground', item.className)} />
          {item.label}
        </li>
      ))}
    </ul>
  )
}

export function SalesPanel({ period, summary, label }: { period: FinancePeriod; summary: Summary; label: string }) {
  const { sales } = period
  return (
    <Panel id="fin-sales-title" title={`omzet vs modal · ${label}`} bodyClassName="gap-3">
      <Headline
        value={summary.margin}
        note={
          summary.marginRate === null
            ? '# margin kotor, belum ada order selesai'
            : `# margin kotor · ${summary.marginRate.toLocaleString('id-ID', { maximumFractionDigits: 1 })}% dari omzet`
        }
      />
      <div className="flex flex-col gap-1.5">
        <SplitBar
          parts={[
            { value: sales.cost, className: 'bg-foreground' },
            { value: summary.margin, className: 'hatch text-foreground' },
          ]}
        />
        <Legend items={[{ label: 'modal provider', className: 'bg-foreground' }, { label: 'margin', className: 'hatch text-foreground' }]} />
      </div>
      <div className="flex flex-col">
        <Row label="omzet penjualan" value={<AnimatedNumber value={sales.revenue} />} />
        <Row label="modal provider" value={<AnimatedNumber value={-sales.cost} />} />
        <Row label="margin kotor" value={<AnimatedNumber value={summary.margin} />} total />
        <Row label="order selesai" value={<AnimatedNumber value={sales.orders} format="count" />} />
        <Row label="omzet/order" value={<AnimatedNumber value={summary.revenuePerOrder} />} />
      </div>
    </Panel>
  )
}

/** A partner gets the rupiah amounts blanked by the server, so they show masked; counts and conversion stay. */
export function TopupPanel({
  period,
  summary,
  label,
  cashiFeeRate,
  partner = false,
}: {
  period: FinancePeriod
  summary: Summary
  label: string
  cashiFeeRate: number
  partner?: boolean
}) {
  const { topups } = period
  return (
    <Panel id="fin-topup-title" title={`konversi topup · ${label}`} bodyClassName="gap-3">
      <Headline
        value={summary.conversion}
        format="percent"
        note={
          summary.ended === 0
            ? '# belum ada topup yang selesai'
            : `# dibayar dari ${summary.ended.toLocaleString('id-ID')} topup yang selesai`
        }
      />
      <div className="flex flex-col gap-1.5">
        <SplitBar
          parts={[
            { value: topups.paid, className: 'bg-foreground' },
            { value: topups.expired, className: 'hatch text-foreground' },
            { value: topups.failed, className: 'bg-danger' },
          ]}
        />
        <Legend
          items={[
            { label: 'dibayar', className: 'bg-foreground' },
            { label: 'kedaluwarsa', className: 'hatch text-foreground' },
            { label: 'gagal', className: 'bg-danger' },
          ]}
        />
      </div>
      <div className="flex flex-col">
        <Row label={`dibayar · ${count(topups.paid)}`} value={<AnimatedNumber value={topups.paidAmount} masked={partner} />} />
        <Row label="kedaluwarsa" value={<AnimatedNumber value={topups.expired} format="count" />} />
        <Row label="gagal" value={<AnimatedNumber value={topups.failed} format="count" />} />
        <Row label="rata-rata topup" value={<AnimatedNumber value={summary.averageTopup} masked={partner} />} total />
        <Row
          label="kode unik − fee gateway"
          value={
            <span>
              {topups.estimated > 0 && '± '}
              <AnimatedNumber value={topups.kept} format="idr-signed" />
            </span>
          }
        />
      </div>
      <Note
        parts={[
          topups.estimated > 0 &&
            `fee cashi ${topups.estimated.toLocaleString('id-ID')} topup tidak tercatat, diestimasi ${formatPercent(cashiFeeRate * 100)}`,
          topups.replaced > 0 && `tidak dihitung: ${topups.replaced.toLocaleString('id-ID')} QRIS diganti user`,
          topups.pending > 0 && `${topups.pending.toLocaleString('id-ID')} masih menunggu`,
        ]}
      />
    </Panel>
  )
}

export function BonusPanel({
  period,
  summary,
  label,
  vouchersAvailable,
}: {
  period: FinancePeriod
  summary: Summary
  label: string
  vouchersAvailable: number | null
}) {
  const hasPromo = period.bonus.some((line) => line.kind === 'promo')
  const hasCorrection = period.bonus.some((line) => line.kind === 'koreksi')
  return (
    <Panel id="fin-bonus-title" title={`rincian bonus · ${label}`} bodyClassName="gap-3">
      <Headline
        value={summary.promo}
        note={
          summary.promoRate === null
            ? '# biaya promo'
            : `# biaya promo · ${summary.promoRate.toLocaleString('id-ID', { maximumFractionDigits: 1 })}% dari omzet`
        }
      />
      <div className="flex flex-col">
        {!hasPromo && <Row label="belum ada promo terpakai" value="—" />}
        {period.bonus.map((line) => (
          <Row key={line.id} label={`${line.label} · ${count(line.count)}`} value={<AnimatedNumber value={line.amount} />} />
        ))}
        <Row label="total bonus" value={<AnimatedNumber value={-summary.bonusTotal} />} total />
        <Row label="bersih setelah bonus dan topup" value={<AnimatedNumber value={summary.net} />} />
      </div>
      <Note
        parts={[
          vouchersAvailable !== null && `${vouchersAvailable.toLocaleString('id-ID')} voucher aktif belum dipakai`,
          hasCorrection && 'refund & penyesuaian admin di luar biaya promo',
        ]}
      />
    </Panel>
  )
}
