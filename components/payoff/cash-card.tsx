'use client'

import Link from 'next/link'
import { Panel, Row, Stat } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { useIsPartner } from '@/components/viewer-context'
import { formatDateTime } from '@/lib/format'
import type { Payoff } from '@/lib/payoff-types'

/** A partner gets the cash figures blanked by the server (payoffForViewer), so they show masked; providers stay. */
export function CashCard({ payoff, preview = false }: { payoff: Payoff; preview?: boolean }) {
  const partner = useIsPartner()
  const { cash, remaining, isPlus, baseline } = payoff
  const change = cash.expected - baseline.cash

  return (
    <Panel
      id="cash-title"
      title="Perkiraan kas di rekening"
      className="flex-1"
      action={
        partner ? undefined : (
          <Link
            href={preview ? '/dev/kas' : '/kas'}
            className="inline-flex h-6 items-center px-1.5 text-xs text-muted-foreground transition-colors hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none"
          >
            [cocokkan]
          </Link>
        )
      }
    >
      <p className="font-sans text-2xl font-bold tracking-tight tabular-nums @md:text-3xl">
        <AnimatedNumber value={cash.expected} delta="right" masked={partner} />
      </p>

      <div className="flex flex-col">
        <Row label="saldo milik user" value={<AnimatedNumber value={cash.liabilities} format="idr-signed" masked={partner} />} />
        <Row label="saldo di provider" value={<AnimatedNumber value={-cash.providersIdr} format="idr-signed" />} />
        <Row
          label={isPlus ? 'posisi plus' : 'sisa defisit'}
          value={<AnimatedNumber value={-remaining} format="idr-signed" masked={partner} />}
        />
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <Stat label="Kas titik awal" value={<AnimatedNumber value={baseline.cash} masked={partner} />} />
        <Stat label="Perubahan" value={<AnimatedNumber value={change} format="idr-signed" masked={partner} />} />
      </dl>

      <p className="mt-auto text-[11px] leading-snug text-muted-foreground text-pretty">
        {partner
          ? '# angka kas dan defisit hanya terlihat oleh pengelola. Progres pelunasan ada di kartu pelunasan.'
          : payoff.reconciled
            ? `# dihitung dari cek kas ${formatDateTime(payoff.reconciled.at)} WIB, lalu gaji diasumsikan ditarik sesuai aturan. kalau rekening lebih kecil, ada pengeluaran di luar gaji.`
            : '# dengan asumsi gaji ditarik sesuai aturan. Dicek seminggu sekali dengan saldo rekening; kalau rekening lebih kecil, ada pengeluaran di luar gaji.'}
      </p>
    </Panel>
  )
}
