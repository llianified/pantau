import Link from 'next/link'
import { Panel, Row } from '@/components/dashboard/panel'
import { ProviderHealthLine } from '@/components/dashboard/provider-health'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { formatDateTime, formatIDR } from '@/lib/format'
import type { Stats } from '@/lib/types'

export function BalancesCard({
  stats,
  saldoHref,
  showUserBalances = true,
}: {
  stats: Stats
  saldoHref: string
  showUserBalances?: boolean
}) {
  const { liabilities, providers, providersIdr, providerHealth, fxRate } = stats
  const users = liabilities.ping.users + liabilities.nokosly.users

  return (
    <div className="flex flex-1 flex-col gap-2">
      {showUserBalances && (
        <section
          aria-labelledby="liab-title"
          className="flex shrink-0 flex-col gap-2 border border-dashed border-foreground p-3 sm:p-4"
        >
          <h2 id="liab-title" className="text-xs font-bold">
            <span aria-hidden="true" className="text-muted-foreground">
              {'> '}
            </span>
            Saldo user tersimpan
          </h2>
          <p className="text-2xl font-bold tracking-tight tabular-nums">
            <AnimatedNumber value={liabilities.total} delta="right" />
          </p>
          <div className="flex flex-col">
            <Row
              source="ping"
              label={`ping · ${liabilities.ping.users.toLocaleString('id-ID')}`}
              value={<AnimatedNumber value={liabilities.ping.total} />}
            />
            <Row
              source="nokosly"
              label={`nokosly · ${liabilities.nokosly.users.toLocaleString('id-ID')}`}
              value={<AnimatedNumber value={liabilities.nokosly.total} />}
            />
          </div>
          <Link
            href={saldoHref}
            className="flex items-center justify-between gap-2 border border-border px-2.5 py-1.5 text-xs transition-colors hover:border-foreground hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none"
          >
            <span>analitik saldo · {users.toLocaleString('id-ID')} user</span>
            <span aria-hidden="true">{'->'}</span>
          </Link>
        </section>
      )}

      <Panel
        id="provider-title"
        title="Saldo provider"
        className="flex-1"
        bodyClassName="gap-2 py-2"
        action={<span className="text-[11px] text-muted-foreground tabular-nums">{formatIDR(fxRate)}/USD</span>}
      >
        <ul className="flex flex-col">
          {providers.map((p) => {
            const share = providersIdr > 0 ? Math.max(0, p.idr) / providersIdr : 0
            const health = providerHealth.find((h) => h.id === p.id)
            return (
              <li
                key={p.id}
                className="flex flex-col gap-1.5 border-b border-dashed border-border py-2 text-xs first:pt-1 last:border-b-0 @md:text-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate">{p.name}</span>
                    <span className="text-[11px] text-muted-foreground">cek {formatDateTime(p.observedAt)}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end tabular-nums">
                    <AnimatedNumber value={p.usd} format="usd" className="font-bold" />
                    <AnimatedNumber value={p.idr} className="text-[11px] text-muted-foreground" />
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className="h-1 flex-1 bg-secondary">
                    <span
                      className="block h-full bg-muted-foreground transition-[width] duration-700 ease-out"
                      style={{ width: `${share * 100}%` }}
                    />
                  </span>
                  <span className="w-8 text-right text-[11px] text-muted-foreground tabular-nums">
                    <span className="sr-only">komposisi dari total saldo provider: </span>
                    {Math.round(share * 100)}%
                  </span>
                </div>
                {health && <ProviderHealthLine health={health} />}
              </li>
            )
          })}
          {providers.length === 0 && <li className="py-1.5 text-xs text-muted-foreground">-- belum ada data provider terbaru</li>}
        </ul>
        <div className="mt-auto flex flex-col gap-0.5 border-t border-foreground pt-2 text-xs @md:text-sm">
          <div className="flex items-baseline justify-between gap-3 font-bold">
            <span>total</span>
            <AnimatedNumber value={providersIdr} className="tabular-nums" />
          </div>
          <span className="text-[11px] text-muted-foreground"># akun dipakai bersama, dihitung sekali</span>
        </div>
      </Panel>
    </div>
  )
}
