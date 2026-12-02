'use client'

import { motion } from 'motion/react'
import { Tag } from '@/components/dashboard/panel'
import { SketchUnderline } from '@/components/motion/sketch-underline'
import { LINE_VARIANTS, PANEL_VARIANTS, SYNC } from '@/components/orders/touch'
import { rateText, returnText } from '@/components/sharing/return-label'
import { fillOf, type GroupDeposit, isSpent, STATE_META, usedNow } from '@/components/sharing/deposit-state'
import { Stamp } from '@/components/sharing/stamp'
import { DetailLine } from '@/components/touch/accordion-item'
import { formatDay, formatIDR, formatUSD } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { SharingPartner } from '@/lib/profit-sharing-types'

/** Held money keeps the stablecoin's decimals (0,5271), unlike deposits in whole cents. */
const heldUsd = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 4 })

export function depositMeta(partner: SharingPartner) {
  return [
    partner.renewDaily ? `${formatUSD(partner.depositUsd)}/hari` : formatUSD(partner.depositUsd),
    partner.provider,
    rateText(partner),
    formatDay(partner.depositDate, { day: 'numeric', month: 'short' }),
  ].filter(Boolean)
}

function TicketMark({ deposit, transferLabel }: { deposit: GroupDeposit; transferLabel: string }) {
  const { partner, state } = deposit
  if (state === 'done') return <Stamp tone="success" sub={formatIDR(partner.owed)}>tuntas</Stamp>
  if (state === 'waiting') return <Stamp tone="warning" sub={transferLabel}>selesai</Stamp>
  if (state === 'renewing') return <Tag tone="info">putar harian</Tag>
  if (state === 'over') return <Tag tone="highlight">lebih bayar</Tag>
  return <Tag tone={partner.unpaid > 0 ? 'warning' : 'neutral'}>{partner.unpaid > 0 ? 'belum lunas' : 'jalan'}</Tag>
}

/** One deposit's own record: its terms, how much of it is used, and the sum of what it owes the friend. */
export function DepositTicket({
  deposit,
  title,
  transferLabel,
}: {
  deposit: GroupDeposit
  title: string
  transferLabel: string
}) {
  const { partner, state } = deposit
  return (
    <motion.div
      variants={PANEL_VARIANTS}
      initial="hidden"
      animate="show"
      className={cn(
        'flex flex-col gap-1 border border-dashed p-2.5',
        state === 'done' ? 'border-success/50' : state === 'waiting' ? 'border-warning/50' : 'border-border',
      )}
    >
      <motion.div variants={LINE_VARIANTS} className="flex items-center justify-between gap-3 pb-1">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs font-bold">{title}</span>
          <span className="text-[11px] text-muted-foreground tabular-nums text-pretty">{depositMeta(partner).join(' · ')}</span>
        </span>
        <TicketMark deposit={deposit} transferLabel={transferLabel} />
      </motion.div>
      <motion.span variants={LINE_VARIANTS} aria-hidden="true" className="relative mb-1 block h-1 bg-border">
        <motion.span
          className={cn('absolute inset-0 origin-left', STATE_META[state].bar)}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: fillOf(partner, state) }}
          transition={SYNC}
        />
      </motion.span>
      <DepositDetails partner={partner} />
    </motion.div>
  )
}

function DepositDetails({ partner }: { partner: SharingPartner }) {
  const toTransfer = Math.max(partner.fullOwed - partner.paid, 0)
  return (
    <>
      <DetailLine
        label={partner.renewDaily ? `modal terpakai · putaran ${partner.rounds}` : 'modal terpakai'}
        value={`${formatUSD(usedNow(partner))} / ${formatUSD(partner.depositUsd)}`}
      />
      {partner.renewing ? (
        // Reinvested every round; it comes back once, from the last round, after a stop day is set in Ping.
        <DetailLine label="modal tetap diputar" value={formatUSD(partner.depositUsd)} tone="muted" />
      ) : (
        <DetailLine label="modal" value={formatIDR(partner.principal)} />
      )}
      {partner.capitalProfit !== null && (
        <DetailLine
          label="margin order deposit ini"
          value={formatIDR(partner.capitalProfit)}
          tone={partner.capitalProfit < 0 ? 'danger' : 'muted'}
        />
      )}
      <DetailLine
        label={`+ ${returnText(partner)}${partner.renewDaily ? ` · ${partner.rounds} putaran` : ''}`}
        value={formatIDR(partner.commission)}
      />
      {partner.heldUsd > 0 && (
        <DetailLine
          label={`+ endapan $${heldUsd.format(partner.heldUsd)}`}
          value={partner.held > 0 ? formatIDR(partner.held) : 'kurs belum diisi'}
          tone={partner.held > 0 ? undefined : 'muted'}
        />
      )}
      <DetailLine label="= hak deposit ini" value={formatIDR(partner.owed)} strong />
      <DetailLine label="− dikirim" value={formatIDR(partner.paid - partner.rolled)} />
      {partner.rolled > 0 && <DetailLine label="− diputar ke deposit baru" value={formatIDR(partner.rolled)} />}
      <DetailLine
        label={partner.unpaid < 0 ? '= lebih ditransfer' : '= belum ditransfer'}
        value={formatIDR(Math.abs(partner.unpaid))}
        tone={partner.unpaid === 0 ? 'success' : undefined}
        strong
      />
      {/* A running deposit keeps one forecast: what is left to transfer once it is spent. */}
      {!isSpent(partner) && !partner.renewing && partner.remainingUsd > 0 && (
        <DetailLine
          // Short enough to stay on one line at phone width; a margin deposit's share of later orders comes on top.
          label={partner.returnModel === 'margin' ? '= transfer nanti + margin' : '= transfer nanti'}
          value={<SketchUnderline>{`± ${formatIDR(toTransfer)}`}</SketchUnderline>}
          strong
        />
      )}
    </>
  )
}
