import { Panel, Row, Stat } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { useIsPartner } from '@/components/viewer-context'
import type { Payoff } from '@/lib/payoff-types'

export function CashCard({ payoff }: { payoff: Payoff }) {
  const { cash, remaining, isPlus, baseline } = payoff
  const change = cash.expected - baseline.cash
  // A partner's payoff carries no cash figures; every amount here shows masked.
  const partner = useIsPartner()

  return (
    <Panel id="cash-title" title="Kas seharusnya di rekening" className="flex-1">
      <p className="text-2xl font-bold tracking-tight tabular-nums @md:text-3xl">
        <AnimatedNumber value={cash.expected} delta="right" masked={partner} />
      </p>

      <div className="flex flex-col">
        <Row label="saldo milik user" value={<AnimatedNumber value={cash.liabilities} masked={partner} />} />
        <Row label="saldo di provider" value={<AnimatedNumber value={-cash.providersIdr} masked={partner} />} />
        <Row
          label={isPlus ? 'posisi plus' : 'sisa defisit'}
          value={<AnimatedNumber value={-remaining} format="idr-signed" masked={partner} />}
        />
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <Stat label="Kas titik awal" value={<AnimatedNumber value={baseline.cash} masked={partner} />} />
        <Stat label="Berubah" value={<AnimatedNumber value={change} format="idr-signed" masked={partner} />} />
      </dl>

      <p className="mt-auto text-[11px] leading-snug text-muted-foreground text-pretty">
        # kalau gaji diambil sesuai aturan. Cocokkan seminggu sekali dengan saldo rekening asli. Kalau rekening lebih
        kecil, berarti ada uang yang kepakai di luar gaji.
      </p>
    </Panel>
  )
}
