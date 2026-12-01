import { Panel, Row, Tag } from '@/components/dashboard/panel'
import { formatDay, formatIDR, formatUSD } from '@/lib/format'
import type { ProfitSharing, SharingPartner } from '@/lib/profit-sharing-types'

const pct = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
/** Held money keeps the stablecoin's decimals (0,5271), unlike deposits in whole cents. */
const heldUsd = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 4 })

function PartnerTag({ partner }: { partner: SharingPartner }) {
  if (partner.unpaid < 0) return <Tag tone="info">lebih bayar</Tag>
  if (partner.unpaid === 0) return <Tag tone="success">lunas</Tag>
  return <Tag tone="warning">belum lunas</Tag>
}

/** Ping records a rolled-over payout as a new deposit under the same name; number them so each one-time deposit stays apart. */
function depositLabels(partners: SharingPartner[]) {
  const totals = new Map<string, number>()
  for (const partner of partners) totals.set(partner.name, (totals.get(partner.name) ?? 0) + 1)
  const seen = new Map<string, number>()
  return partners.map((partner) => {
    const index = (seen.get(partner.name) ?? 0) + 1
    seen.set(partner.name, index)
    return (totals.get(partner.name) ?? 0) > 1 ? `${partner.name} · deposit ${index}` : partner.name
  })
}

function PartnerItem({ partner, label }: { partner: SharingPartner; label: string }) {
  const spent = partner.remainingUsd === 0 && partner.depositUsd > 0
  const toTransfer = Math.max(partner.fullOwed - partner.paid, 0)

  return (
    <li className="flex flex-col gap-2 border border-dashed border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="truncate text-sm font-bold">{label}</p>
          <p className="text-[11px] text-muted-foreground @md:text-xs">
            {`modal ${formatUSD(partner.depositUsd)}${partner.provider ? ` di ${partner.provider}` : ''} · komisi ${pct.format(partner.returnPercent)}% · sejak ${formatDay(partner.depositDate, { day: 'numeric', month: 'short' })}`}
          </p>
        </div>
        <PartnerTag partner={partner} />
      </div>

      <div>
        <Row label="modal terpakai" value={`${formatUSD(partner.usedUsd)} / ${formatUSD(partner.depositUsd)}`} />
        <Row label="modal kembali" value={formatIDR(partner.principal)} />
        <Row label={`+ komisi ${pct.format(partner.returnPercent)}%`} value={formatIDR(partner.commission)} />
        {partner.heldUsd > 0 && (
          <Row
            label={`+ endapan $${heldUsd.format(partner.heldUsd)}`}
            value={partner.held > 0 ? formatIDR(partner.held) : 'kurs belum diisi'}
          />
        )}
        <Row label="= hak teman" value={formatIDR(partner.owed)} />
        <Row label="sudah ditransfer" value={`− ${formatIDR(partner.paid)}`} />
        <Row
          total
          label={partner.unpaid < 0 ? 'lebih ditransfer' : 'belum ditransfer'}
          value={formatIDR(Math.abs(partner.unpaid))}
        />
      </div>

      <p className="text-[11px] text-muted-foreground text-pretty @md:text-xs">
        {'# '}
        {spent
          ? 'Deposit ini selesai: modal sudah habis terpakai, jadi hak teman dari deposit ini tidak bertambah lagi.'
          : `Sisa modal ${formatUSD(partner.remainingUsd)}. Kalau habis terpakai, hak deposit ini ± ${formatIDR(partner.fullOwed)}${partner.paid > 0 ? `, perlu ditransfer ± ${formatIDR(toTransfer)}` : ''}. Minggu berjalan sudah masuk ${formatIDR(partner.thisWeek)}.`}
      </p>
    </li>
  )
}

export function PartnersCard({ sharing }: { sharing: ProfitSharing }) {
  const labels = depositLabels(sharing.partners)

  return (
    <Panel title="hak tiap teman" id="sharing-partners" className="h-full" bodyClassName="overflow-y-auto">
      {sharing.partners.length === 0 ? (
        <p className="text-xs text-muted-foreground"># belum ada teman yang investasi. Tambahkan di admin Ping.</p>
      ) : (
        <ul className="flex flex-col gap-3 @3xl:grid @3xl:grid-cols-2">
          {sharing.partners.map((partner, index) => (
            <PartnerItem key={partner.id} partner={partner} label={labels[index]} />
          ))}
        </ul>
      )}
    </Panel>
  )
}
