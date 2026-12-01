'use client'

import { motion, useReducedMotion } from 'motion/react'
import { Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { RollingNumber } from '@/components/motion/rolling-number'
import { LINE_VARIANTS, PANEL_VARIANTS } from '@/components/orders/touch'
import { CapitalMeter } from '@/components/sharing/capital-meter'
import { depositLabels } from '@/lib/deposit-labels'
import { formatDateTime, formatDay, formatIDR, formatUSD } from '@/lib/format'
import type { ProfitSharing, SharingPartner, SharingProfit } from '@/lib/profit-sharing-types'
import { cn } from '@/lib/utils'

const pct = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const wholePct = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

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

/** Rupiah that rolls to each new value; the delta sits over the dotted leader, so it masks the dots with the card colour. */
function Money({ value, masked }: { value: number; masked?: boolean }) {
  return (
    <AnimatedNumber value={value} delta="left" deltaTone={false} deltaClassName="bg-foreground px-1" masked={masked} />
  )
}

/** A dotted-leader ledger line on the inverted card; lines print in one after another, like the order details. */
function Line({ label, value, total }: { label: React.ReactNode; value: React.ReactNode; total?: boolean }) {
  return (
    <motion.div
      variants={LINE_VARIANTS}
      className={cn('flex items-baseline gap-2 py-0.5 text-xs @md:text-sm', total && 'mt-1 border-t border-current/60 pt-1.5 font-bold')}
    >
      <dt className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className={cn('min-w-0 text-pretty', !total && 'opacity-70')}>{label}</span>
        <span aria-hidden="true" className="min-w-3 flex-1 translate-y-[-0.25em] border-b border-dotted border-current/30" />
      </dt>
      <dd className="shrink-0 tabular-nums">{value}</dd>
    </motion.div>
  )
}

function Ledger({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.dl variants={PANEL_VARIANTS} className={cn('flex flex-col', className)}>
      {children}
    </motion.dl>
  )
}

/** Boxed block in the same style as the deposit cards: the left edge carries the block's status colour. */
function Section({
  title,
  meta,
  accent = 'border-l-current',
  children,
}: {
  title: string
  meta?: React.ReactNode
  accent?: string
  children: React.ReactNode
}) {
  return (
    <motion.section
      variants={PANEL_VARIANTS}
      aria-label={title}
      className={cn('flex flex-col gap-2 border border-l-4 border-current/25 p-2.5 @md:p-3', accent)}
    >
      <motion.div variants={LINE_VARIANTS} className="flex items-center justify-between gap-2 text-xs @md:text-sm">
        <h3 className="font-bold">{title}</h3>
        {meta}
      </motion.div>
      {children}
    </motion.section>
  )
}

function Meta({ children }: { children: React.ReactNode }) {
  return <span className="text-[11px] opacity-70 tabular-nums @md:text-xs">{children}</span>
}

/** A status line in the same boxed style; `[i]` informs, `[!]` warns that numbers may still move. */
function Banner({ kind, children }: { kind: 'info' | 'warning'; children: React.ReactNode }) {
  return (
    <motion.p
      variants={LINE_VARIANTS}
      role="status"
      className={cn(
        'border border-l-4 border-current/25 px-2.5 py-2 text-[11px] font-bold text-pretty @md:text-xs',
        kind === 'info' ? 'border-l-info' : 'border-l-warning',
      )}
    >
      <span aria-hidden="true">{kind === 'info' ? '[i] ' : '[!] '}</span>
      {children}
    </motion.p>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <motion.p variants={LINE_VARIANTS} className="text-[11px] opacity-70 text-pretty @md:text-xs">
      {'# '}
      {children}
    </motion.p>
  )
}

function DepositTag({ partner }: { partner: SharingPartner }) {
  if (partner.unpaid > 0) return <Tag tone="warning">belum lunas</Tag>
  if (partner.unpaid < 0) return <Tag tone="info">lebih bayar</Tag>
  if (partner.usedUsd === 0) return <Tag>belum terpakai</Tag>
  return <Tag tone="success">{partner.remainingUsd === 0 ? 'selesai' : 'lunas'}</Tag>
}

const DEPOSIT_SEGMENTS = 16

/** Status colour on the card's edge, matching its tag, so a glance down the list shows which deposits still owe money. */
function depositAccent(partner: SharingPartner) {
  if (partner.unpaid > 0) return 'border-l-warning'
  if (partner.unpaid < 0) return 'border-l-info'
  if (partner.usedUsd === 0) return 'border-l-current'
  return 'border-l-success'
}

/** Spent share of one deposit, in the same segmented style as the capital meter; a running deposit's spending edge breathes. */
function DepositUsage({ partner }: { partner: SharingPartner }) {
  const reduceMotion = useReducedMotion()
  const ratio = partner.depositUsd > 0 ? Math.min(partner.usedUsd / partner.depositUsd, 1) : 0
  const percent = Math.round(ratio * 100)
  const filled = partner.usedUsd > 0 ? Math.max(1, Math.round(ratio * DEPOSIT_SEGMENTS)) : 0
  const running = partner.remainingUsd > 0 && partner.usedUsd > 0

  return (
    <div
      role="meter"
      aria-label="Modal deposit terpakai"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={`${percent}% dari ${formatUSD(partner.depositUsd)} terpakai`}
      className="flex items-center gap-2"
    >
      <span className="flex h-2.5 flex-1 gap-0.5">
        {Array.from({ length: DEPOSIT_SEGMENTS }, (_, i) => {
          const lit = i < filled
          const edge = running && lit && i === filled - 1 && !reduceMotion
          return (
            <motion.span
              key={i}
              aria-hidden="true"
              className="flex-1 bg-current"
              initial={{ opacity: 0.15 }}
              animate={{ opacity: lit ? (edge ? [1, 0.35, 1] : 1) : 0.15 }}
              transition={
                edge
                  ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut', delay: 0.2 + i * 0.02 }
                  : { duration: 0.25, delay: lit ? 0.2 + i * 0.02 : 0 }
              }
            />
          )
        })}
      </span>
      <span aria-hidden="true" className="w-9 shrink-0 text-right text-[10px] font-bold tabular-nums @md:text-xs">
        {`${percent}%`}
      </span>
    </div>
  )
}

/** One deposit: what it is owed, how much orders have spent of it, and whether that has been transferred. */
function DepositRow({ partner, label }: { partner: SharingPartner; label: string }) {
  const partlyPaid = partner.unpaid > 0 && partner.unpaid < partner.owed

  return (
    <motion.li
      variants={LINE_VARIANTS}
      className={cn('flex flex-col gap-2 border border-l-4 border-current/25 p-2.5 text-xs @md:text-sm', depositAccent(partner))}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate font-bold">{label}</span>
        <DepositTag partner={partner} />
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="text-[10px] opacity-70 @md:text-xs">hak deposit ini</span>
          <span className="text-lg leading-tight font-bold tracking-tight tabular-nums">
            <Money value={partner.owed} />
          </span>
        </div>
        <div className="flex shrink-0 flex-col items-end text-[10px] tabular-nums opacity-70 @md:text-xs">
          {partner.provider && <span>{partner.provider}</span>}
          <span>{`${formatUSD(partner.usedUsd)} / ${formatUSD(partner.depositUsd)}`}</span>
        </div>
      </div>
      <DepositUsage partner={partner} />
      {partlyPaid && (
        <span className="text-[10px] opacity-70 @md:text-xs">{`sisa belum ditransfer ${formatIDR(partner.unpaid)}`}</span>
      )}
    </motion.li>
  )
}

/**
 * The summary total adds every deposit ever made, and a rolled-over payout is both the old deposit's transfer and the new
 * deposit's capital; listing each deposit's own share shows where the total comes from.
 */
function DepositBreakdown({ partners }: { partners: SharingPartner[] }) {
  const labels = depositLabels(partners)
  const rows = partners
    .map((partner, index) => ({ partner, label: labels[index] }))
    .filter(({ partner }) => partner.depositUsd > 0 || partner.owed > 0)

  return (
    <motion.div variants={PANEL_VARIANTS} className="flex flex-col gap-2">
      <motion.div variants={LINE_VARIANTS} className="flex items-center justify-between gap-2 text-xs @md:text-sm">
        <h3 className="font-bold">rincian per deposit</h3>
        <Meta>{`${rows.length} deposit`}</Meta>
      </motion.div>
      <motion.ul variants={PANEL_VARIANTS} className="flex flex-col gap-2" aria-label="Hak per deposit">
        {rows.map(({ partner, label }) => (
          <DepositRow key={partner.id} partner={partner} label={label} />
        ))}
      </motion.ul>
      <Note>hasil yang diputar lagi lunas di deposit lama lalu jadi modal deposit baru, jadi tercatat di dua deposit.</Note>
    </motion.div>
  )
}

/** The manager's earnings; a partner receives `null` and sees the same ledger masked. */
function OwnerProfit({ profit, since, source }: { profit: SharingProfit | null; since: string; source: string }) {
  const masked = profit === null
  const value = (pick: (p: SharingProfit) => number) => <Money value={profit ? pick(profit) : 0} masked={masked} />
  return (
    <Section title={masked ? 'untung pengelola' : 'untung anda'} meta={<Tag>privat</Tag>}>
      <Ledger>
        <Line label="profit dari modal teman" value={value((p) => p.capital)} />
        <Line label="− komisi teman" value={value((p) => p.capital - p.managerNet)} />
        <Line total label={masked ? '= untung pengelola' : '= untung anda'} value={value((p) => p.managerNet)} />
      </Ledger>
      <Ledger className="border-t border-dashed border-current/30 pt-1.5">
        <Line label={`total profit semua order ${source} sejak ${since}`} value={value((p) => p.total)} />
        <Line label="dari ping" value={value((p) => p.ping)} />
        <Line label="dari nokosly" value={value((p) => p.nokosly)} />
      </Ledger>
      <Note>
        {masked ? 'hanya terlihat oleh pengelola.' : 'hanya terlihat oleh pengelola, tidak dikirim ke akun teman.'}
      </Note>
    </Section>
  )
}

export function SummaryCard({ sharing }: { sharing: ProfitSharing }) {
  const reduceMotion = useReducedMotion()
  const { totals, capital, profit } = sharing
  const since = formatDay(sharing.startDate, { day: 'numeric', month: 'short' })
  const source = sharing.sharedProviders.join(' + ')
  const state = transferState(totals.unpaid)
  const rate = sharedRate(sharing)
  const commissionLabel = rate === null ? 'komisi' : `komisi ${pct.format(rate)}%`
  const funded = sharing.partners.filter((partner) => partner.depositUsd > 0)
  const active = funded.filter((partner) => partner.remainingUsd > 0)
  const deposits = funded.length
  const finished = deposits - active.length
  // Per friend, a payout already made only offsets their own projection, so this is what is owed now on the running deposits.
  const owedNow = totals.fullUnpaid - totals.restOwed

  return (
    <section
      aria-labelledby="sharing-summary-title"
      className="@container flex min-h-0 flex-1 flex-col overflow-y-auto bg-foreground p-3 text-background sm:p-4"
    >
      <motion.div
        variants={PANEL_VARIANTS}
        initial={reduceMotion ? false : 'hidden'}
        animate="show"
        className="flex flex-col gap-3"
      >
        <motion.div variants={LINE_VARIANTS} className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <h2 id="sharing-summary-title" className="font-bold">
            <span aria-hidden="true">$ </span>transfer --teman
          </h2>
          {state.tag}
        </motion.div>

        <motion.div variants={LINE_VARIANTS} className="flex flex-col gap-1">
          <p className="text-xs font-bold opacity-70">{state.label}</p>
          <p className="text-4xl font-bold tracking-tight tabular-nums @md:text-5xl">
            <RollingNumber value={Math.abs(totals.unpaid)} delta />
          </p>
          <p className="text-[11px] opacity-70 text-pretty @md:text-xs">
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
        </motion.div>

        {capital.exhausted && (
          <Banner kind="info">
            {`${deposits > 1 ? `Semua ${deposits} deposit teman (total ${formatUSD(capital.depositUsd)})` : `Modal teman ${formatUSD(capital.depositUsd)}`} sudah habis terpakai${capital.exhaustedAt ? ` (${formatDateTime(capital.exhaustedAt)} WIB)` : ''}. Hak teman sudah final: modal kembali + komisi. Order setelahnya memakai modal pengelola.`}
          </Banner>
        )}

        {sharing.orders.uncosted > 0 && (
          <Banner kind="warning">
            {`${sharing.orders.uncosted} order ${source} belum punya biaya provider atau kurs, jadi belum memakai modal teman. Angka di bawah bisa naik setelah biayanya tercatat.`}
          </Banner>
        )}

        <Section
          title="hitungan hak"
          meta={deposits > 1 ? <Meta>{`total ${deposits} deposit`}</Meta> : undefined}
          accent={totals.unpaid > 0 ? 'border-l-warning' : totals.unpaid < 0 ? 'border-l-info' : 'border-l-success'}
        >
          <Ledger>
            <Line label="modal terpakai" value={`${formatUSD(capital.usedUsd)} / ${formatUSD(capital.depositUsd)}`} />
            <Line label="modal kembali" value={<Money value={totals.principal} />} />
            <Line label={`+ ${commissionLabel}`} value={<Money value={totals.commission} />} />
            {totals.held > 0 && <Line label="+ endapan (tanpa komisi)" value={<Money value={totals.held} />} />}
            <Line
              total
              label={deposits > 1 ? `= hak ${deposits} deposit (total)` : '= hak teman'}
              value={<Money value={totals.owed} />}
            />
            <Line
              label={deposits > 1 ? '− sudah ditransfer / diputar lagi' : '− sudah ditransfer'}
              value={<Money value={totals.paid} />}
            />
            <Line
              total
              label={totals.unpaid < 0 ? '= lebih ditransfer' : '= belum ditransfer'}
              value={<Money value={Math.abs(totals.unpaid)} />}
            />
          </Ledger>
        </Section>

        {deposits > 1 && <DepositBreakdown partners={sharing.partners} />}

        {capital.depositUsd > 0 && (
          <Section
            title="sisa modal"
            meta={
              capital.exhausted ? (
                <Tag tone="success">habis</Tag>
              ) : (
                <Tag tone="info" pulse>
                  {active.length > 1 ? `${active.length} aktif` : 'aktif'}
                </Tag>
              )
            }
            accent={capital.exhausted ? 'border-l-success' : 'border-l-info'}
          >
            <motion.div variants={LINE_VARIANTS}>
              {capital.exhausted ? (
                <CapitalMeter label="semua deposit" remainingUsd={0} depositUsd={capital.depositUsd} />
              ) : (
                <CapitalMeter
                  label={active.length > 1 ? `${active.length} deposit aktif` : 'deposit aktif'}
                  remainingUsd={capital.remainingUsd}
                  depositUsd={totals.activeDepositUsd}
                />
              )}
            </motion.div>
            {!capital.exhausted && (
              <Ledger>
                <Line
                  label={`sisa ${formatUSD(capital.remainingUsd)} + ${commissionLabel} saat habis`}
                  value={`± ${formatIDR(totals.restOwed)}`}
                />
                <Line
                  label={owedNow < 0 ? '− lebih ditransfer' : '+ belum ditransfer sekarang'}
                  value={formatIDR(Math.abs(owedNow))}
                />
                <Line total label="= perlu ditransfer saat modal habis" value={`± ${formatIDR(totals.fullUnpaid)}`} />
              </Ledger>
            )}
            <Note>
              {capital.exhausted
                ? `Modal sudah terpakai semua untuk order ${source} sejak ${since}.`
                : `Tiap deposit dihitung sekali: modal kembali + ${commissionLabel} dari nominal deposit itu. ${finished > 0 ? `${finished} deposit yang sudah habis tidak ikut lagi. ` : ''}Perkiraan pakai kurs ${formatIDR(sharing.fxRate)}/USD.`}
            </Note>
          </Section>
        )}

        <OwnerProfit profit={profit} since={since} source={source} />

        <motion.details
          variants={LINE_VARIANTS}
          className="group border border-l-4 border-current/25 border-l-current p-2.5 text-[11px] @md:p-3 @md:text-xs"
        >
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
        </motion.details>
      </motion.div>
    </section>
  )
}
