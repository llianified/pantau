import { Panel, Row, Stat } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import type { Payoff } from '@/lib/payoff-types'

export function CashCard({ payoff }: { payoff: Payoff }) {
  const { cash, remaining, isPlus, baseline } = payoff
  const change = cash.expected - baseline.cash

  return (
    <Panel id="cash-title" title="Kas seharusnya di rekening" className="flex-1">
      <p className="text-glow text-3xl font-bold tracking-tighter tabular-nums @md:text-4xl">
        <AnimatedNumber value={cash.expected} delta="right" />
      </p>

      <div className="flex flex-col">
        <Row label="saldo milik user" value={<AnimatedNumber value={cash.liabilities} />} />
        <Row label="saldo di provider" value={<AnimatedNumber value={-cash.providersIdr} />} />
        <Row
          label={isPlus ? 'posisi plus' : 'sisa defisit'}
          value={<AnimatedNumber value={-remaining} format="idr-signed" />}
        />
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <Stat label="Kas titik awal" value={<AnimatedNumber value={baseline.cash} />} />
        <Stat label="Berubah" value={<AnimatedNumber value={change} format="idr-signed" />} />
      </dl>

      <p className="mt-auto text-[11px] leading-snug text-muted-foreground text-pretty">
        # kalau gaji diambil sesuai aturan. Cocokkan seminggu sekali dengan saldo rekening asli. Kalau rekening lebih
        kecil, berarti ada uang yang kepakai di luar gaji.
      </p>
    </Panel>
  )
}
