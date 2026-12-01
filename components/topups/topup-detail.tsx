'use client'

import { ArrowUpRight } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { Swatch, Tag } from '@/components/dashboard/panel'
import { Scrambled, useScramble } from '@/components/motion/scramble'
import { Secret } from '@/components/motion/secret'
import { CopyId, formatDateTime, type Line, SIDES, SidePanel, SwipeSides } from '@/components/orders/order-detail'
import { type RailStep, StepRail } from '@/components/orders/order-timeline'
import { LINE_VARIANTS, PANEL_VARIANTS, useMediaQuery, useNow } from '@/components/orders/touch'
import { useIsPartner } from '@/components/viewer-context'
import { formatIDR } from '@/lib/format'
import { formatClock, msBetween } from '@/lib/order-detail'
import { ISSUE_TONE } from '@/lib/status-tones'
import type { FeedTopup } from '@/lib/topup-types'

export function topupStatusLabel(topup: Pick<FeedTopup, 'status' | 'rawStatus'>) {
  switch (topup.status) {
    case 'menunggu':
      return 'menunggu bayar'
    case 'lunas':
      return 'lunas'
    case 'gagal':
      return 'gagal bayar'
    case 'batal':
      return topup.rawStatus === 'expired' ? 'kedaluwarsa' : 'dibatalkan'
  }
}

/** Created, paid on the QRIS, and the money landing in the user's balance. */
function topupSteps(topup: FeedTopup): RailStep[] {
  const { status } = topup
  return [
    { key: 'dibuat', label: 'qris dibuat', at: topup.createdAt, state: 'done' },
    {
      key: 'bayar',
      label: status === 'lunas' || status === 'menunggu' ? 'dibayar' : topupStatusLabel(topup),
      at: topup.paidAt,
      state: status === 'lunas' ? 'done' : status === 'menunggu' ? 'current' : status === 'gagal' ? 'failed' : 'ended',
    },
    {
      key: 'masuk',
      label: 'saldo masuk',
      at: topup.paidAt,
      state: status === 'lunas' ? 'done' : status === 'menunggu' ? 'pending' : 'skipped',
    },
  ]
}

export function TopupDetail({ topup }: { topup: FeedTopup }) {
  const reduceMotion = useReducedMotion()
  // A partner's feed zeroes every amount, so those lines show masked.
  const partner = useIsPartner()
  const wide = useMediaQuery('(min-width: 1024px)')
  const nowMs = useNow()
  const progress = useScramble(true, 640)
  const typed = (text: string, salt: number) => <Scrambled text={text} progress={progress} salt={salt} />

  const waited = msBetween(topup.createdAt, topup.paidAt)
  const fee = topup.paid - topup.credited
  const railColor = topup.status === 'gagal' ? 'bg-danger' : topup.status === 'batal' ? 'bg-muted-foreground' : 'bg-foreground'

  const userLines: Line[] = [
    { label: 'akun', value: typed(topup.user ?? '—', 7), caseSensitive: true },
    { label: 'dibayar', value: partner ? <Secret /> : formatIDR(topup.paid) },
    {
      label: 'biaya + kode unik',
      value: partner ? <Secret /> : fee > 0 ? formatIDR(fee) : '—',
      tone: partner || fee > 0 ? undefined : 'muted',
    },
    {
      label: 'saldo masuk',
      value: partner ? <Secret /> : formatIDR(topup.credited),
      tone: topup.status === 'lunas' ? 'success' : 'muted',
    },
    {
      label: 'bonus',
      value:
        partner && topup.bonus !== null ? (
          <Secret format="idr-signed" />
        ) : topup.bonus ? (
          formatIDR(topup.bonus, { sign: true })
        ) : (
          '—'
        ),
      tone: partner && topup.bonus !== null ? undefined : topup.bonus ? 'success' : 'muted',
    },
    {
      label: 'status',
      value: topupStatusLabel(topup),
      tone:
        topup.status === 'gagal'
          ? 'danger'
          : topup.status === 'batal'
            ? 'muted'
            : topup.status === 'lunas'
              ? 'success'
              : 'warning',
    },
    {
      label: 'waktu bayar',
      value:
        waited !== null
          ? formatClock(waited)
          : topup.status === 'menunggu'
            ? `${formatClock(nowMs - Date.parse(topup.createdAt))}…`
            : '—',
      tone: waited === null && topup.status !== 'menunggu' ? 'muted' : undefined,
    },
  ]

  const adminLines: Line[] = [
    { label: 'referensi', value: typed(topup.reference, 4), caseSensitive: true },
    { label: 'status mentah', value: typed(topup.rawStatus, 8) },
    {
      label: 'dilunasi lewat',
      value: topup.settledBy ?? '—',
      tone: topup.settledBy === 'manual' ? 'warning' : topup.settledBy ? undefined : 'muted',
    },
    { label: 'masalah', value: topup.issue ?? 'aman', tone: topup.issue ? 'danger' : 'muted' },
    { label: 'dibuat', value: formatDateTime(topup.createdAt) },
    {
      label: 'dibayar',
      value: topup.paidAt ? formatDateTime(topup.paidAt) : topup.status === 'menunggu' ? 'belum' : 'tidak tercatat',
      tone: topup.paidAt ? undefined : 'muted',
    },
  ]

  const userPanel = <SidePanel title={SIDES[0]} lines={userLines} heading={wide} />
  const adminPanel = <SidePanel title={SIDES[1]} lines={adminLines} heading={wide} />

  return (
    <motion.div
      variants={PANEL_VARIANTS}
      initial={reduceMotion ? false : 'hidden'}
      animate="show"
      className="flex flex-col gap-3 border-t border-dashed border-border px-3 pt-3 pb-4 sm:px-4"
    >
      <motion.div
        variants={LINE_VARIANTS}
        className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground"
      >
        <CopyId id={topup.reference} what="referensi" />
        <span className="flex items-center gap-1.5">
          <Swatch source={topup.source} className="size-2" />
          {topup.source}
        </span>
        <span className="tabular-nums">umur {formatClock(nowMs - Date.parse(topup.createdAt))}</span>
        {topup.issue && (
          <Tag tone={ISSUE_TONE}>
            !<span>{topup.issue}</span>
          </Tag>
        )}
      </motion.div>

      <motion.div variants={LINE_VARIANTS} className="py-1">
        <StepRail
          steps={topupSteps(topup)}
          label="perjalanan topup"
          live="warning"
          railColor={railColor}
        />
      </motion.div>

      {wide ? (
        <div className="grid grid-cols-2 gap-8">
          {userPanel}
          {adminPanel}
        </div>
      ) : (
        <SwipeSides panels={[userPanel, adminPanel]} label="sisi topup" />
      )}

      {topup.href && (
        <motion.a
          variants={LINE_VARIANTS}
          whileTap={{ scale: 0.98 }}
          href={topup.href}
          target="_blank"
          rel="noreferrer"
          className="flex h-9 items-center justify-between gap-2 border border-foreground px-3 text-xs font-bold transition-colors hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none pointer-coarse:h-11 lg:w-72 lg:self-end"
        >
          <span>
            <span aria-hidden="true">{'> '}</span>buka di admin {topup.source}
          </span>
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </motion.a>
      )}
    </motion.div>
  )
}
