import Link from 'next/link'
import { Panel, Row, Tag } from '@/components/dashboard/panel'
import { ProviderHealthStats } from '@/components/dashboard/provider-health'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { formatDateTime, formatIDR } from '@/lib/format'
import type { ProviderBalance, ProviderHealth, Stats } from '@/lib/types'
import { cn } from '@/lib/utils'

export function BalancesCard({
  stats,
  saldoHref,
  partner = false,
}: {
  stats: Stats
  saldoHref: string
  /** Masks the user balance amounts and provider spend, which the server leaves out for a partner. */
  partner?: boolean
}) {
  const { liabilities, providers, providersIdr, providerHealth, fxRate } = stats
  const users = liabilities.ping.users + liabilities.nokosly.users
  const lowCount = providerHealth.filter((h) => h.lowRunway).length

  return (
    <div className="flex flex-1 flex-col gap-2">
      <Panel id="liab-title" title="Saldo user tersimpan" className="shrink-0" bodyClassName="gap-2">
        <p className="text-2xl font-bold tracking-tight tabular-nums">
          <AnimatedNumber value={liabilities.total} delta="right" masked={partner} />
        </p>
        <div className="flex flex-col">
          <Row
            source="ping"
            label={`ping · ${liabilities.ping.users.toLocaleString('id-ID')} user`}
            value={<AnimatedNumber value={liabilities.ping.total} masked={partner} />}
          />
          <Row
            source="nokosly"
            label={`nokosly · ${liabilities.nokosly.users.toLocaleString('id-ID')} user`}
            value={<AnimatedNumber value={liabilities.nokosly.total} masked={partner} />}
          />
        </div>
        <Link
          href={saldoHref}
          className="flex items-center justify-between gap-2 border border-border px-2.5 py-1.5 text-xs transition-[background-color,color,border-color,scale] select-none hover:border-foreground hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none active:scale-[0.98] pointer-coarse:h-11 pointer-coarse:active:bg-foreground pointer-coarse:active:text-background"
        >
          <span>analitik saldo · {users.toLocaleString('id-ID')} user</span>
          <span aria-hidden="true">{'->'}</span>
        </Link>
      </Panel>

      <Panel
        id="provider-title"
        title="Saldo provider"
        className="flex-1"
        bodyClassName="gap-0 py-1 sm:py-1"
        action={lowCount > 0 ? <Tag tone="warning">{lowCount} menipis</Tag> : undefined}
      >
        <ul className="flex flex-col">
          {providers.map((p) => (
            <ProviderItem
              key={p.id}
              provider={p}
              share={providersIdr > 0 ? Math.max(0, p.idr) / providersIdr : 0}
              health={providerHealth.find((h) => h.id === p.id)}
              masked={partner}
            />
          ))}
          {providers.length === 0 && (
            <li className="py-3 text-xs text-muted-foreground">-- belum ada data provider terbaru</li>
          )}
        </ul>
        <div className="mt-auto flex flex-col gap-0.5 border-t border-foreground py-2 text-xs @md:text-sm">
          <div className="flex items-baseline justify-between gap-3 font-bold">
            <span>total</span>
            <AnimatedNumber value={providersIdr} className="tabular-nums" />
          </div>
          <span className="text-[11px] text-muted-foreground text-pretty">
            # kurs {formatIDR(fxRate)}/USD · akun dipakai bersama, dihitung sekali
          </span>
        </div>
      </Panel>
    </div>
  )
}

function ProviderItem({
  provider,
  share,
  health,
  masked,
}: {
  provider: ProviderBalance
  share: number
  health?: ProviderHealth
  masked: boolean
}) {
  const low = health?.lowRunway ?? false

  return (
    <li className="border-b border-dashed border-border py-3 last:border-b-0">
      <div className={cn('flex flex-col gap-2', low && 'border-l-2 border-warning pl-2.5')}>
        <div className="flex items-start justify-between gap-3 text-xs @md:text-sm">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate font-bold">{provider.name}</span>
              {low && <Tag tone="warning">saldo menipis</Tag>}
            </span>
            <span className="text-[11px] text-muted-foreground">cek {formatDateTime(provider.observedAt)}</span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-0.5 tabular-nums">
            <AnimatedNumber value={provider.usd} format="usd" className={cn('font-bold', low && 'text-warning')} />
            <AnimatedNumber value={provider.idr} className="text-[11px] text-muted-foreground" />
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-1 flex-1 bg-secondary">
            <span
              className={cn(
                'block h-full transition-[width] duration-700 ease-out',
                low ? 'bg-warning' : 'bg-muted-foreground',
              )}
              style={{ width: `${share * 100}%` }}
            />
          </span>
          <span className="w-8 text-right text-[11px] text-muted-foreground tabular-nums">
            <span className="sr-only">komposisi dari total saldo provider: </span>
            {Math.round(share * 100)}%
          </span>
        </div>

        {health && <ProviderHealthStats health={health} masked={masked} />}
      </div>
    </li>
  )
}
