'use client'

import { motion } from 'motion/react'
import { useState } from 'react'
import { Panel, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { haptic, LINE_VARIANTS, SYNC } from '@/components/orders/touch'
import {
  type DepositState,
  fillOf,
  focusDeposit,
  groupPartners,
  type PartnerGroup,
  STATE_META,
} from '@/components/sharing/deposit-state'
import { DepositTicket, depositMeta } from '@/components/sharing/deposit-ticket'
import { Stamp } from '@/components/sharing/stamp'
import { AccordionItem, DetailLine, useAccordion } from '@/components/touch/accordion-item'
import { formatIDR } from '@/lib/format'
import { transferDayLabel } from '@/lib/profit-sharing-calc'
import { cn } from '@/lib/utils'
import type { ProfitSharing } from '@/lib/profit-sharing-types'

const LEGEND_ORDER: DepositState[] = ['over', 'running', 'renewing', 'waiting', 'done']

/** What the friend should expect next, for every deposit of theirs together. */
function GroupMark({ group, transferLabel }: { group: PartnerGroup; transferLabel: string }) {
  if (group.unpaid < 0) return <Tag tone="highlight">lebih bayar</Tag>
  if (group.done) return <Stamp tone="success" size="sm">tuntas</Stamp>
  // Spent deposits and daily returns both go out with the weekly transfer.
  const weekly = group.deposits.some(
    ({ partner, state }) => state === 'waiting' || (state === 'renewing' && partner.unpaid > 0),
  )
  if (weekly) return <Tag tone="warning">{transferLabel}</Tag>
  if (group.deposits.some(({ state }) => state === 'renewing')) return <Tag tone="info">putar harian</Tag>
  if (group.unpaid > 0) return <Tag tone="warning">belum lunas</Tag>
  return <Tag>jalan</Tag>
}

function Legend({ group }: { group: PartnerGroup }) {
  const counts = LEGEND_ORDER.map((state) => ({
    state,
    count: group.deposits.filter((deposit) => deposit.state === state).length,
  })).filter(({ count }) => count > 0)
  return (
    <span className="flex min-w-0 items-center gap-2.5 overflow-hidden whitespace-nowrap tabular-nums">
      {counts.map(({ state, count }) => (
        <span key={state} className="flex items-center gap-1">
          <span aria-hidden="true" className={cn('size-1.5 shrink-0', STATE_META[state].bar)} />
          {`${count} ${STATE_META[state].label}`}
        </span>
      ))}
    </span>
  )
}

/** One segment per deposit, oldest first, so the friend reads their history at a glance. */
function DepositTrack({ group }: { group: PartnerGroup }) {
  return (
    <span aria-hidden="true" className="flex gap-0.5">
      {group.deposits.map(({ partner, state }) => (
        <span key={partner.id} className="relative block h-1 flex-1 overflow-hidden bg-border">
          <motion.span
            className={cn('absolute inset-0 origin-left', STATE_META[state].bar)}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: fillOf(partner, state) }}
            transition={SYNC}
          />
        </span>
      ))}
    </span>
  )
}

function GroupHeader({ group, transferLabel }: { group: PartnerGroup; transferLabel: string }) {
  const single = group.deposits.length === 1
  return (
    <motion.span variants={LINE_VARIANTS} className={cn('flex flex-col gap-1.5', group.done && 'opacity-80')}>
      <span className="flex items-baseline justify-between gap-2">
        <span className="truncate text-sm font-bold">{group.name}</span>
        <span className={cn('shrink-0 text-sm font-bold tabular-nums', group.done && 'text-muted-foreground')}>
          <span className="sr-only">{group.unpaid < 0 ? 'lebih ditransfer ' : 'belum ditransfer '}</span>
          <AnimatedNumber value={Math.abs(group.unpaid)} />
        </span>
      </span>
      <span className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        {single ? (
          <span className="truncate tabular-nums">{depositMeta(group.deposits[0].partner).join(' · ')}</span>
        ) : (
          <Legend group={group} />
        )}
        <GroupMark group={group} transferLabel={transferLabel} />
      </span>
      <DepositTrack group={group} />
    </motion.span>
  )
}

function DepositSwitcher({
  group,
  selected,
  onSelect,
}: {
  group: PartnerGroup
  selected: string
  onSelect: (id: string) => void
}) {
  return (
    <motion.div
      variants={LINE_VARIANTS}
      role="group"
      aria-label={`Rincian per deposit ${group.name}`}
      className="grid gap-1 pt-2"
      style={{ gridTemplateColumns: `repeat(${group.deposits.length}, minmax(0, 1fr))` }}
    >
      {group.deposits.map(({ partner, number, state }) => {
        const active = partner.id === selected
        const meta = STATE_META[state]
        return (
          <button
            key={partner.id}
            type="button"
            aria-pressed={active}
            onClick={() => {
              if (active) return
              haptic(6)
              onSelect(partner.id)
            }}
            className={cn(
              'relative flex min-w-0 flex-col items-start gap-1 overflow-hidden border px-2 pt-2 pb-1.5 text-left text-[11px] leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground pointer-coarse:py-2.5',
              active ? 'border-foreground bg-foreground text-background' : 'border-border hover:border-foreground',
            )}
          >
            <span aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-0.5', meta.bar)} />
            <span className="font-bold">{`deposit ${number}`}</span>
            <span className={cn('max-w-full truncate', active ? 'text-background' : meta.text)}>{meta.label}</span>
          </button>
        )
      })}
    </motion.div>
  )
}

/** A friend's panel: their one total first, then each deposit's own record behind a switch. */
function GroupDetails({ group, transferLabel }: { group: PartnerGroup; transferLabel: string }) {
  const [selected, setSelected] = useState(() => focusDeposit(group).partner.id)
  const single = group.deposits.length === 1
  const deposit = group.deposits.find(({ partner }) => partner.id === selected) ?? focusDeposit(group)

  if (single) return <DepositTicket deposit={deposit} title="rincian deposit" transferLabel={transferLabel} />

  // The same three steps as each deposit's own record, summed, so the total adds up on the card.
  const owed = group.deposits.reduce((total, { partner }) => total + partner.owed, 0)
  const rolled = group.deposits.reduce((total, { partner }) => total + partner.rolled, 0)
  const sent = group.deposits.reduce((total, { partner }) => total + partner.paid, 0) - rolled

  return (
    <>
      <DetailLine label={`hak dari ${group.deposits.length} deposit`} value={formatIDR(owed)} />
      <DetailLine label="− dikirim" value={formatIDR(sent)} />
      {rolled > 0 && <DetailLine label="− diputar ke deposit baru" value={formatIDR(rolled)} />}
      <DetailLine
        label={group.unpaid < 0 ? '= lebih ditransfer' : '= belum ditransfer'}
        value={formatIDR(Math.abs(group.unpaid))}
        tone={group.unpaid === 0 ? 'success' : undefined}
        strong
      />
      <DepositSwitcher group={group} selected={deposit.partner.id} onSelect={setSelected} />
      <DepositTicket
        key={deposit.partner.id}
        deposit={deposit}
        title={`deposit ${deposit.number} dari ${group.deposits.length}`}
        transferLabel={transferLabel}
      />
    </>
  )
}

export function PartnersCard({ sharing }: { sharing: ProfitSharing }) {
  const groups = groupPartners(sharing.partners)
  const transferLabel = transferDayLabel(sharing.generatedAt) === 'hari ini' ? 'transfer hari ini' : 'transfer senin'
  const first = groups.find((group) => !group.done) ?? groups[0]
  const accordion = useAccordion<string>(first?.key ?? null)
  const settled = groups.reduce(
    (total, group) => total + group.deposits.filter(({ state }) => state === 'done').length,
    0,
  )

  return (
    <Panel
      title="hak tiap partner"
      id="sharing-partners"
      className="h-full"
      bodyClassName="overflow-y-auto"
      scroller
      action={
        groups.length > 0 && (
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {`${sharing.partners.length} deposit${settled > 0 ? ` · ${settled} tuntas` : ''}`}
          </span>
        )
      }
    >
      {groups.length === 0 ? (
        <p className="text-xs text-muted-foreground"># belum ada partner yang investasi. Tambahkan di admin Ping.</p>
      ) : (
        <ul className="-mx-3 -my-3 flex flex-col sm:-mx-4 sm:-my-4" aria-label="Partner">
          {groups.map((group) => (
            <AccordionItem
              key={group.key}
              open={accordion.openKey === group.key}
              onToggle={() => accordion.toggle(group.key)}
              className="border-b border-dashed border-border last:border-b-0"
              headerClassName="px-3 py-2.5 pointer-coarse:py-3 sm:px-4"
              header={<GroupHeader group={group} transferLabel={transferLabel} />}
            >
              <GroupDetails group={group} transferLabel={transferLabel} />
            </AccordionItem>
          ))}
        </ul>
      )}
    </Panel>
  )
}
