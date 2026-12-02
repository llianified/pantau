'use client'

import { motion, useReducedMotion } from 'motion/react'
import { Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { RollingNumber } from '@/components/motion/rolling-number'
import { SketchUnderline } from '@/components/motion/sketch-underline'
import { LINE_VARIANTS, PANEL_VARIANTS } from '@/components/orders/touch'
import { CapitalMeter } from '@/components/sharing/capital-meter'
import { returnLabel } from '@/components/sharing/return-label'
import { formatDateTime, formatDay, formatIDR, formatUSD } from '@/lib/format'
import { transferDayLabel } from '@/lib/profit-sharing-calc'
import type { ProfitSharing, SharingProfit } from '@/lib/profit-sharing-types'
import { cn } from '@/lib/utils'

function transferState(unpaid: number) {
  if (unpaid > 0) return { label: 'Belum ditransfer ke partner', tag: <Tag tone="warning">belum lunas</Tag> }
  if (unpaid < 0) return { label: 'Kelebihan transfer ke partner', tag: <Tag tone="info">lebih bayar</Tag> }
  return { label: 'Belum ditransfer ke partner', tag: <Tag tone="success">lunas</Tag> }
}

/** Rupiah that rolls to each new value; the delta sits over the dotted leader, so it masks the dots with the card colour. */
function Money({ value, masked }: { value: number; masked?: boolean }) {
  return (
    <AnimatedNumber value={value} delta="left" deltaTone={false} deltaClassName="bg-foreground px-1" masked={masked} />
  )
}

/** A dotted-leader ledger line on the inverted card; lines print in one after another, like the order details. */
function Line({ label, value, total, className }: { label: React.ReactNode; value: React.ReactNode; total?: boolean; className?: string }) {
  return (
    <motion.div
      variants={LINE_VARIANTS}
      className={cn('flex items-baseline gap-2 py-0.5 text-xs @md:text-sm', total && 'mt-1 border-t border-current/60 pt-1.5 font-bold', className)}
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

/** One labelled group of lines on the card, set off by a dashed rule. */
function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <motion.div variants={PANEL_VARIANTS} className="flex flex-col gap-1.5 border-t border-dashed border-current/30 pt-3">
      <motion.p variants={LINE_VARIANTS} className="text-xs font-bold opacity-70">
        {title}
      </motion.p>
      <Ledger>{children}</Ledger>
    </motion.div>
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

/** The manager's earnings; friends see them too, by the owner's choice (a `null` profit still renders masked). */
function OwnerProfit({ profit, since }: { profit: SharingProfit | null; since: string }) {
  const masked = profit === null
  const value = (pick: (p: SharingProfit) => number) => <Money value={profit ? pick(profit) : 0} masked={masked} />
  return (
    <motion.div variants={PANEL_VARIANTS} className="flex flex-col gap-1.5 border-t border-dashed border-current/30 pt-3">
      <Note>
        {masked ? 'hanya terlihat oleh pengelola.' : 'untung pengelola, terbuka juga untuk partner.'}
      </Note>
      <Ledger>
        <Line label="profit dari modal partner" value={value((p) => p.capital)} />
        <Line label="− untung partner" value={value((p) => p.capital - p.managerNet)} />
        <Line total label="= untung pengelola" value={value((p) => p.managerNet)} />
        <Line label={`total profit sejak ${since}`} value={value((p) => p.total)} />
        <Line label="dari ping" value={value((p) => p.ping)} />
        <Line label="dari nokosly" value={value((p) => p.nokosly)} />
      </Ledger>
    </motion.div>
  )
}

export function SummaryCard({ sharing }: { sharing: ProfitSharing }) {
  const reduceMotion = useReducedMotion()
  const { totals, capital, profit } = sharing
  const since = formatDay(sharing.startDate, { day: 'numeric', month: 'short' })
  const source = sharing.sharedProviders.join(' + ')
  const state = transferState(totals.unpaid)
  const commissionLabel = returnLabel(sharing.partners)
  const funded = sharing.partners.filter((partner) => partner.depositUsd > 0)
  const active = funded.filter((partner) => partner.remainingUsd > 0)
  // Only fixed deposits project a return; a margin deposit's share depends on orders not made yet.
  const activeFixed = active.filter((partner) => partner.returnModel === 'fixed' && !partner.renewing)
  const renewing = sharing.partners.filter((partner) => partner.renewing).length
  const activeMargin = active.length - activeFixed.length
  const deposits = funded.length
  const finished = deposits - active.length
  // Per friend, a payout already made only offsets their own projection, so this is what is owed now on the running deposits.
  const owedNow = totals.fullUnpaid - totals.restOwed
  // Friends are paid weekly on Monday; finished deposits wait for it instead of rolling over the same day.
  const transferDay = transferDayLabel(sharing.generatedAt)
  // Everything of the friends' still with the manager: capital that keeps working or is unspent, and what is owed now.
  const moneyHeld = totals.capitalRenewing + totals.capitalUnspent + Math.max(totals.unpaid, 0)
  // The card keeps only figures and alerts; what explains them today sits in "cara hitung", ahead of the standing rules.
  const todayNotes = [
    totals.unpaid > 0 && totals.unpaidThisWeek >= totals.unpaid
      ? `Belum ditransfer: semua dari minggu berjalan; naik tiap ada order ${source} yang memakai modal partner.`
      : totals.unpaid > 0 && totals.unpaidThisWeek > 0
        ? `Belum ditransfer: termasuk ${formatIDR(totals.unpaidThisWeek)} dari minggu berjalan; naik tiap ada order ${source} yang memakai modal partner.`
        : totals.unpaid > 0
          ? 'Belum ditransfer: semua dari minggu yang sudah selesai.'
          : totals.unpaid < 0
            ? 'Transfer sudah melebihi hak partner; selisihnya terpotong dari hak berikutnya.'
            : 'Semua hak partner sudah ditransfer.',
    ...(capital.exhausted
      ? [`Modal sudah terpakai semua untuk order ${source} sejak ${since}. Hak partner sudah final: modal kembali + ${commissionLabel}. Order setelahnya memakai modal pengelola.`]
      : capital.depositUsd > 0
        ? [`Tiap deposit dihitung sekali: modal kembali + ${commissionLabel} dari deposit itu. ${finished > 0 ? `${finished} deposit yang sudah habis tidak ikut lagi. ` : ''}${activeMargin > 0 ? 'Bagian margin belum masuk perkiraan, menyusul sesuai order. ' : ''}Perkiraan pakai kurs ${formatIDR(sharing.fxRate)}/USD.`]
        : []),
    ...(renewing > 0
      ? [`${renewing} deposit diputar harian: modalnya tetap diputar dan tidak masuk perkiraan; hasil tiap putaran ditransfer tiap Senin. Modal kembali setelah putaran terakhir.`]
      : []),
    ...(sharing.orders.uncosted > 0
      ? [`${sharing.orders.uncosted} order ${source} belum punya biaya provider atau kurs, jadi belum memakai modal partner sampai biayanya tercatat.`]
      : []),
  ]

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
            <span aria-hidden="true">$ </span>transfer --partner
          </h2>
          {state.tag}
        </motion.div>

        {/* The one figure to act on: what goes out on the next transfer day. */}
        <motion.div variants={LINE_VARIANTS} className="flex flex-col gap-1">
          <p className="text-xs font-bold opacity-70">
            {totals.unpaid > 0 ? `transfer ${transferDay}` : totals.unpaid < 0 ? 'lebih ditransfer' : 'semua sudah ditransfer'}
          </p>
          <p className="text-4xl font-bold tracking-tight tabular-nums @md:text-5xl">
            {totals.unpaid > 0 ? (
              <SketchUnderline>
                <RollingNumber value={totals.unpaid} delta />
              </SketchUnderline>
            ) : (
              <RollingNumber value={Math.abs(totals.unpaid)} delta />
            )}
          </p>
        </motion.div>

        {capital.exhausted && (
          <motion.p
            variants={LINE_VARIANTS}
            role="status"
            className="border border-current px-2.5 py-1.5 text-[11px] font-bold text-pretty @md:text-xs"
          >
            <span aria-hidden="true">[i] </span>
            {`Modal partner ${formatUSD(capital.depositUsd)} selesai${capital.exhaustedAt ? ` ${formatDateTime(capital.exhaustedAt)} WIB` : ''}; hak partner sudah final${totals.unpaid > 0 ? `, ditransfer ${transferDay}` : ''}.`}
          </motion.p>
        )}

        {sharing.orders.uncosted > 0 && (
          <motion.p
            variants={LINE_VARIANTS}
            role="status"
            className="border border-current px-2.5 py-1.5 text-[11px] font-bold text-pretty @md:text-xs"
          >
            <span aria-hidden="true">[!] </span>
            {`${sharing.orders.uncosted} order belum punya biaya provider; angka bisa naik.`}
          </motion.p>
        )}

        <Block title="uang partner di pengelola">
          {totals.capitalRenewing > 0 && (
            <Line label={`modal diputar · ${renewing} deposit`} value={`± ${formatIDR(totals.capitalRenewing)}`} />
          )}
          {totals.capitalUnspent > 0 && <Line label="modal belum terpakai" value={`± ${formatIDR(totals.capitalUnspent)}`} />}
          <Line label="belum ditransfer" value={<Money value={Math.max(totals.unpaid, 0)} />} />
          <Line total label="= total" value={`${moneyHeld > Math.max(totals.unpaid, 0) ? '± ' : ''}${formatIDR(moneyHeld)}`} />
        </Block>

        <Block title="untung partner">
          {totals.funded > 0 && <Line label="uang masuk" value={formatIDR(totals.funded)} />}
          <Line label={`untung sejak ${since}`} value={<Money value={totals.commission} />} />
          <Line label="untung minggu ini" value={<Money value={totals.commissionThisWeek} />} />
        </Block>

        <motion.details variants={LINE_VARIANTS} className="group/rincian">
          <summary className="cursor-pointer list-none text-[11px] font-bold opacity-80 outline-offset-2 hover:opacity-100 @md:text-xs [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="mr-1.5 inline-block transition-transform group-open/rincian:rotate-90">
              {'>'}
            </span>
            rincian hak
          </summary>
          <div className="mt-2 flex flex-col gap-3">
            <Ledger>
              <Line
                label={deposits > 1 ? `modal terpakai · ${deposits} deposit` : 'modal terpakai'}
                value={`${formatUSD(capital.usedUsd)} / ${formatUSD(capital.depositUsd)}`}
              />
              <Line label="modal" value={<Money value={totals.principal} />} />
              <Line label={`+ ${commissionLabel}`} value={<Money value={totals.commission} />} />
              {totals.held > 0 && <Line label="+ endapan" value={<Money value={totals.held} />} />}
              <Line total label="= hak partner" value={<Money value={totals.owed} />} />
              <Line label="− dikirim" value={<Money value={totals.paid - totals.rolled} />} />
              {totals.rolled > 0 && <Line label="− diputar ke deposit baru" value={<Money value={totals.rolled} />} />}
              <Line
                total
                label={totals.unpaid < 0 ? '= lebih ditransfer' : '= belum ditransfer'}
                value={<Money value={Math.abs(totals.unpaid)} />}
              />
            </Ledger>
            {capital.depositUsd > 0 && !capital.exhausted && (
              <>
                <CapitalMeter
                  label={active.length > 1 ? `sisa modal · ${active.length} deposit aktif` : 'sisa modal deposit aktif'}
                  remainingUsd={capital.remainingUsd}
                  depositUsd={totals.activeDepositUsd}
                />
                {totals.restOwed > 0 && (
                  <Ledger>
                    <Line
                      label={`sisa ${formatUSD(capital.remainingUsd)}${activeFixed.length > 0 ? ` + ${returnLabel(activeFixed)}` : ''} saat habis`}
                      value={`± ${formatIDR(totals.restOwed)}`}
                    />
                    <Line
                      label={owedNow < 0 ? '− lebih ditransfer' : '+ belum ditransfer sekarang'}
                      value={formatIDR(Math.abs(owedNow))}
                    />
                    <Line total label="= perlu ditransfer nanti" value={`± ${formatIDR(totals.fullUnpaid)}`} />
                  </Ledger>
                )}
              </>
            )}
          </div>
        </motion.details>

        <OwnerProfit profit={profit} since={since} />

        <motion.details variants={LINE_VARIANTS} className="group text-[11px] @md:text-xs">
          <summary className="cursor-pointer list-none font-bold opacity-80 outline-offset-2 hover:opacity-100 [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="mr-1.5 inline-block transition-transform group-open:rotate-90">
              {'>'}
            </span>
            cara hitung
          </summary>
          <ul className="mt-2 flex flex-col gap-1.5 opacity-70">
            {[...todayNotes, ...sharing.notes].map((note) => (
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
