import { Panel, Tag } from '@/components/dashboard/panel'
import { formatIDR } from '@/lib/format'
import type { ProfitSharing } from '@/lib/profit-sharing-types'

const pct = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })

export function PartnersCard({ sharing }: { sharing: ProfitSharing }) {
  return (
    <Panel title="bagian tiap partner" id="sharing-partners" className="h-full" bodyClassName="overflow-y-auto">
      <ul className="flex flex-col gap-3">
        {sharing.partners.map((partner) => {
          const tag =
            partner.unpaid < 0 ? (
              <Tag tone="info">lebih bayar {formatIDR(-partner.unpaid)}</Tag>
            ) : partner.unpaid === 0 ? (
              <Tag tone="success">lunas</Tag>
            ) : (
              <Tag tone="warning">sisa {formatIDR(partner.unpaid)}</Tag>
            )
          return (
            <li key={partner.id} className="flex flex-col gap-2 border border-dashed border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-sm font-bold">
                  {partner.name}
                  <span className="ml-2 font-normal text-muted-foreground">{pct.format(partner.sharePercent)}%</span>
                </p>
                {tag}
              </div>
              <dl className="grid grid-cols-3 gap-2 text-xs">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-muted-foreground">bagian</dt>
                  <dd className="truncate font-bold tabular-nums">{formatIDR(partner.share)}</dd>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-muted-foreground">dibayar</dt>
                  <dd className="truncate tabular-nums">{formatIDR(partner.paid)}</dd>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-muted-foreground">minggu ini</dt>
                  <dd className="truncate tabular-nums">{formatIDR(partner.thisWeek)}</dd>
                </div>
              </dl>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
