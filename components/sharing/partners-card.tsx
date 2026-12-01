'use client'

import { motion } from 'motion/react'
import { Panel, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { ENTER_EASE, LINE_VARIANTS } from '@/components/orders/touch'
import { AccordionItem, DetailLine, useAccordion } from '@/components/touch/accordion-item'
import { SketchUnderline } from '@/components/motion/sketch-underline'
import { rateText, returnText } from '@/components/sharing/return-label'
import { formatDay, formatIDR, formatUSD } from '@/lib/format'
import { transferDayLabel } from '@/lib/profit-sharing-calc'
import type { ProfitSharing, SharingPartner } from '@/lib/profit-sharing-types'

/** Held money keeps the stablecoin's decimals (0,5271), unlike deposits in whole cents. */
const heldUsd = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 4 })

/** Spent for good: a daily deposit still renewing opens again tomorrow, so it is never finished. */
const isSpent = (partner: SharingPartner) => partner.remainingUsd === 0 && partner.depositUsd > 0 && !partner.renewing

/** Used of the deposit, or of a daily deposit's current round. */
const usedNow = (partner: SharingPartner) => (partner.renewDaily ? partner.depositUsd - partner.remainingUsd : partner.usedUsd)

/** A spent deposit with money still owed waits for the weekly transfer, so both the owner and the friend see it is finished. */
function PartnerTag({ partner, transferDay }: { partner: SharingPartner; transferDay: string }) {
  if (partner.unpaid < 0) return <Tag tone="info">lebih bayar</Tag>
  // Its returns go out every Monday while the principal keeps working.
  if (partner.renewing) return <Tag tone="info">putar harian</Tag>
  if (partner.unpaid > 0 && isSpent(partner)) {
    return <Tag tone="warning">{transferDay === 'hari ini' ? 'selesai · tf hari ini' : 'selesai · tunggu senin'}</Tag>
  }
  if (partner.unpaid > 0) return <Tag tone="warning">belum lunas</Tag>
  return <Tag tone="success">{isSpent(partner) ? 'selesai' : 'lunas'}</Tag>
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

function DepositHeader({ partner, label, transferDay }: { partner: SharingPartner; label: string; transferDay: string }) {
  const used = partner.depositUsd > 0 ? Math.min(usedNow(partner) / partner.depositUsd, 1) : 0
  const meta = [
    partner.renewDaily ? `${formatUSD(partner.depositUsd)}/hari` : formatUSD(partner.depositUsd),
    partner.provider,
    rateText(partner),
    formatDay(partner.depositDate, { day: 'numeric', month: 'short' }),
  ].filter(Boolean)

  return (
    <motion.span variants={LINE_VARIANTS} className="flex flex-col gap-1.5">
      <span className="flex items-baseline justify-between gap-2">
        <span className="truncate text-sm font-bold">{label}</span>
        <span className="shrink-0 text-sm font-bold tabular-nums">
          <span className="sr-only">{partner.unpaid < 0 ? 'lebih ditransfer ' : 'belum ditransfer '}</span>
          <AnimatedNumber value={Math.abs(partner.unpaid)} />
        </span>
      </span>
      <span className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="truncate tabular-nums">{meta.join(' · ')}</span>
        <PartnerTag partner={partner} transferDay={transferDay} />
      </span>
      <span aria-hidden="true" className="relative block h-1 bg-border">
        <motion.span
          className="absolute inset-y-0 left-0 bg-foreground"
          initial={{ width: 0 }}
          animate={{ width: `${used * 100}%` }}
          transition={{ duration: 0.9, delay: 0.2, ease: ENTER_EASE }}
        />
      </span>
    </motion.span>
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
        strong
      />
      {/* Notes moved to "cara hitung"; a running deposit keeps one figure: what is left to transfer once it is spent. */}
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

const SETTLED = 'settled'

/** Spent and paid in full: kept as a record, but folded away so the friend only sees what still moves or is owed. */
const isSettled = (partner: SharingPartner) => isSpent(partner) && partner.unpaid === 0

export function PartnersCard({ sharing }: { sharing: ProfitSharing }) {
  const labels = depositLabels(sharing.partners)
  const deposits = sharing.partners.map((partner, index) => ({ partner, label: labels[index] }))
  const current = deposits.filter(({ partner }) => !isSettled(partner))
  const settled = deposits.filter(({ partner }) => isSettled(partner))
  const transferDay = transferDayLabel(sharing.generatedAt)
  // The deposit still moving starts open; a finished one still owed comes next.
  const first = current.find(({ partner }) => partner.remainingUsd > 0 || partner.renewing) ?? current[0]
  const accordion = useAccordion<string>(first?.partner.id ?? null)

  return (
    <Panel
      title="hak tiap deposit"
      id="sharing-partners"
      className="h-full"
      bodyClassName="overflow-y-auto"
      scroller
      action={
        sharing.partners.length > 0 && (
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {`${current.length} berjalan${settled.length > 0 ? ` · ${settled.length} lunas` : ''}`}
          </span>
        )
      }
    >
      {sharing.partners.length === 0 ? (
        <p className="text-xs text-muted-foreground"># belum ada teman yang investasi. Tambahkan di admin Ping.</p>
      ) : (
        <ul className="-mx-3 -my-3 flex flex-col sm:-mx-4 sm:-my-4" aria-label="Deposit teman">
          {current.map(({ partner, label }) => (
            <AccordionItem
              key={partner.id}
              open={accordion.openKey === partner.id}
              onToggle={() => accordion.toggle(partner.id)}
              className="border-b border-dashed border-border last:border-b-0"
              headerClassName="px-3 py-2.5 pointer-coarse:py-3 sm:px-4"
              header={<DepositHeader partner={partner} label={label} transferDay={transferDay} />}
            >
              <DepositDetails partner={partner} />
            </AccordionItem>
          ))}
          {settled.length > 0 && (
            <AccordionItem
              open={accordion.openKey === SETTLED}
              onToggle={() => accordion.toggle(SETTLED)}
              className="border-b border-dashed border-border last:border-b-0"
              headerClassName="px-3 py-2.5 pointer-coarse:py-3 sm:px-4"
              header={
                <span className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
                  <span className="truncate font-bold">{`${settled.length} deposit lunas`}</span>
                  <span className="shrink-0 tabular-nums">{`untung ${formatIDR(settled.reduce((total, { partner }) => total + partner.commission, 0))}`}</span>
                </span>
              }
            >
              {settled.map(({ partner, label }) => (
                <DetailLine
                  key={partner.id}
                  // Short enough for one line at phone width; the date is in the deposit's own record.
                  label={`${label} · ${formatUSD(partner.depositUsd)}`}
                  // The fold's header already says these are profits.
                  value={formatIDR(partner.commission)}
                />
              ))}
            </AccordionItem>
          )}
        </ul>
      )}
    </Panel>
  )
}
