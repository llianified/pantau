import { Panel, Row, Tag } from '@/components/dashboard/panel'
import { CashoutSimulation } from '@/components/sharing/cashout-simulation'
import { formatDay, formatIDR, formatUSD } from '@/lib/format'
import type { ProfitSharing, SharingPartner } from '@/lib/profit-sharing-types'

const pct = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })

function PartnerTag({ partner }: { partner: SharingPartner }) {
  if (partner.unpaid < 0) return <Tag tone="info">lebih bayar</Tag>
  if (partner.unpaid === 0) return <Tag tone="success">lunas</Tag>
  return <Tag tone="warning">belum lunas</Tag>
}

function PartnerItem({
  partner,
  since,
  fxRate,
  provider,
}: {
  partner: SharingPartner
  since: string
  fxRate: number
  provider: string
}) {
  return (
    <li className="flex flex-col gap-2 border border-dashed border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="truncate text-sm font-bold">{partner.name}</p>
          <p className="text-[11px] text-muted-foreground @md:text-xs">
            porsi {pct.format(partner.sharePercent)}%
            {partner.capitalUsd !== null && ` · modal ${formatUSD(partner.capitalUsd)} (tetap)`}
            {` · sejak ${since}`}
          </p>
        </div>
        <PartnerTag partner={partner} />
      </div>

      <div>
        <Row label="total bagian" value={formatIDR(partner.share)} />
        <Row label="sudah ditransfer" value={`− ${formatIDR(partner.paid)}`} />
        <Row
          total
          label={partner.unpaid < 0 ? 'lebih ditransfer' : 'belum ditransfer'}
          value={formatIDR(Math.abs(partner.unpaid))}
        />
      </div>

      <p className="text-[11px] text-muted-foreground text-pretty @md:text-xs">
        {'# '}
        Sudah termasuk {formatIDR(partner.thisWeek)} dari minggu berjalan (masih bisa berubah).
      </p>

      <CashoutSimulation partner={partner} fxRate={fxRate} provider={provider} />
    </li>
  )
}

export function PartnersCard({ sharing }: { sharing: ProfitSharing }) {
  const since = formatDay(sharing.startDate, { day: 'numeric', month: 'short' })
  const provider = sharing.sharedProviders.join(' + ') || 'provider'

  return (
    <Panel title="bagian tiap teman" id="sharing-partners" className="h-full" bodyClassName="overflow-y-auto">
      {sharing.partners.length === 0 ? (
        <p className="text-xs text-muted-foreground"># belum ada teman di pembagian ini. Tambahkan di admin Ping.</p>
      ) : (
        <ul className="flex flex-col gap-3 @3xl:grid @3xl:grid-cols-2">
          {sharing.partners.map((partner) => (
            <PartnerItem key={partner.id} partner={partner} since={since} fxRate={sharing.fxRate} provider={provider} />
          ))}
        </ul>
      )}
    </Panel>
  )
}
