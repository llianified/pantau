import { motion } from 'motion/react'
import { Panel, Row, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { formatIDR } from '@/lib/format'
import type { ProfitSharing, SharingPartner } from '@/lib/profit-sharing-types'
import { cn } from '@/lib/utils'

const pct = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })

const SLICE_COLORS = ['bg-info', 'bg-highlight', 'bg-warning', 'bg-success', 'bg-foreground', 'bg-muted-foreground']

function sliceColor(index: number) {
  return SLICE_COLORS[index % SLICE_COLORS.length]
}

function paidStatus(partner: SharingPartner) {
  if (partner.unpaid > 0) {
    return {
      tag: <Tag tone="warning">kurang {formatIDR(partner.unpaid)}</Tag>,
      text: `Masih kurang ${formatIDR(partner.unpaid)}. Tinggal kirim ke ${partner.name}.`,
    }
  }
  if (partner.unpaid < 0) {
    return {
      tag: <Tag tone="info">lebih {formatIDR(-partner.unpaid)}</Tag>,
      text: `Kelebihan ${formatIDR(-partner.unpaid)}. Tidak usah kirim dulu, nanti ketutup sendiri kalau untung nambah.`,
    }
  }
  if (partner.share === 0) {
    return { tag: <Tag tone="muted">belum ada</Tag>, text: 'Belum ada untung yang bisa dibagi.' }
  }
  return { tag: <Tag tone="success">lunas</Tag>, text: `Pas. Semua bagian ${partner.name} sudah dikirim.` }
}

function PartnerItem({ partner, index }: { partner: SharingPartner; index: number }) {
  const status = paidStatus(partner)
  const sent = partner.share > 0 ? Math.min(partner.paid / partner.share, 1) : partner.paid > 0 ? 1 : 0

  return (
    <li className="flex flex-col gap-2 border border-dashed border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        <p className="flex min-w-0 items-center gap-2 text-sm font-bold">
          <span aria-hidden="true" className={cn('size-2.5 shrink-0', sliceColor(index))} />
          <span className="min-w-0 break-words">{partner.name}</span>
          <span className="shrink-0 font-normal text-muted-foreground">{pct.format(partner.sharePercent)}%</span>
        </p>
        {status.tag}
      </div>

      <div className="flex flex-col">
        <Row label="Bagiannya" value={<AnimatedNumber value={partner.share} delta="left" deltaTone={false} />} />
        <Row label="Sudah dikirim" value={formatIDR(partner.paid)} />
      </div>

      <div aria-hidden="true" className="h-1.5 w-full bg-muted">
        <motion.div
          className={cn('h-full', sliceColor(index))}
          initial={false}
          animate={{ width: `${sent * 100}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      </div>

      <p className="text-xs text-muted-foreground text-pretty">
        {'# '}
        {status.text}
      </p>
    </li>
  )
}

export function PartnersCard({ sharing, className }: { sharing: ProfitSharing; className?: string }) {
  const loss = sharing.totals.profit < 0
  const cake = sharing.partners.map((partner) => `${partner.name} dapat ${pct.format(partner.sharePercent)}`).join(', ')

  return (
    <Panel title="dibagi begini" id="sharing-partners" className={className}>
      <p className="text-xs text-muted-foreground text-pretty">
        {'# '}
        {loss
          ? 'Lagi rugi, jadi belum ada kue yang bisa dibagi.'
          : `Bayangin untungnya kue 100 potong: ${cake} potong.`}
      </p>

      <div aria-hidden="true" className="flex h-3 w-full gap-px">
        {sharing.partners.map((partner, index) => (
          <div
            key={partner.id}
            className={cn('h-full', sliceColor(index))}
            style={{ width: `${partner.sharePercent}%` }}
          />
        ))}
      </div>

      <ul className="flex flex-col gap-3">
        {sharing.partners.map((partner, index) => (
          <PartnerItem key={partner.id} partner={partner} index={index} />
        ))}
      </ul>
    </Panel>
  )
}
