import { Panel, Swatch } from '@/components/dashboard/panel'
import { secretText } from '@/components/motion/secret'
import { useIsPartner } from '@/components/viewer-context'
import { average, type BalanceSummary, formatPercent, share } from '@/lib/balance-summary'
import { IDLE_AFTER_DAYS, SMALL_BALANCE_BELOW } from '@/lib/balance-types'
import { formatIDR } from '@/lib/format'
import type { OrderSource } from '@/lib/order-types'
import { cn } from '@/lib/utils'

type Finding = { key: string; tone?: 'danger' | 'warning'; text: React.ReactNode }

function B({ children }: { children: React.ReactNode }) {
  return <span className="font-bold text-foreground">{children}</span>
}

export function BalanceInsights({
  summary,
  perSource,
}: {
  summary: BalanceSummary
  perSource: Partial<Record<OrderSource, BalanceSummary>>
}) {
  const small = formatIDR(SMALL_BALANCE_BELOW)
  // A partner's amounts are shares of the grand total, not rupiah, so every amount shows masked.
  const partner = useIsPartner()
  const idr = (value: number) => (partner ? secretText() : formatIDR(value))
  const findings: Finding[] = [
    {
      key: 'idle',
      tone: share(summary.idle.total, summary.total) >= 0.2 ? 'danger' : undefined,
      text: (
        <>
          <B>{formatPercent(share(summary.idle.total, summary.total))}</B> saldo ({idr(summary.idle.total)}) milik{' '}
          {summary.idle.users.toLocaleString('id-ID')} user yang diam lebih dari {IDLE_AFTER_DAYS} hari.
        </>
      ),
    },
    {
      key: 'small',
      tone: 'warning',
      text: (
        <>
          <B>{formatPercent(share(summary.small.users, summary.users))}</B> user bersaldo cuma menyisakan di bawah {small} —
          totalnya {idr(summary.small.total)}.
        </>
      ),
    },
    {
      key: 'small-idle',
      tone: 'danger',
      text: (
        <>
          Kecil <span className="text-muted-foreground">dan</span> mengendap: <B>{idr(summary.smallIdle.total)}</B> dari{' '}
          {summary.smallIdle.users.toLocaleString('id-ID')} user. Ini yang paling mungkin tidak pernah dipakai lagi.
        </>
      ),
    },
    {
      key: 'avg',
      text: (
        <>
          Rata-rata saldo user aktif <B>{idr(average(summary.active))}</B> vs mengendap{' '}
          <B>{idr(average(summary.idle))}</B>.
        </>
      ),
    },
  ]

  if (summary.never.users > 0) {
    findings.push({
      key: 'never',
      text: (
        <>
          {summary.never.users.toLocaleString('id-ID')} user punya saldo ({idr(summary.never.total)}) tapi belum pernah
          order atau topup — biasanya bonus atau referral.
        </>
      ),
    })
  }

  const sources = Object.entries(perSource) as [OrderSource, BalanceSummary][]

  return (
    // Grows into spare room but never shrinks below its findings: in the scrolling phone pane under the matrix, a
    // shrinkable panel collapsed to a bare line while its text spilled out past the border.
    <Panel id="insights-title" title="Temuan" className="shrink-0 grow" bodyClassName="gap-2">
      <ul className="flex flex-col gap-2 text-xs leading-relaxed text-muted-foreground text-pretty @md:text-sm">
        {findings.map((finding) => (
          <li key={finding.key} className="flex gap-2">
            <span
              aria-hidden="true"
              className={cn(
                'mt-[0.45em] size-1.5 shrink-0',
                finding.tone === 'danger' ? 'bg-danger' : finding.tone === 'warning' ? 'bg-warning' : 'bg-muted-foreground',
              )}
            />
            <span>{finding.text}</span>
          </li>
        ))}
      </ul>

      {sources.length > 1 && (
        <dl className="mt-1 grid grid-cols-2 gap-2 border-t border-dashed border-border pt-2 text-[11px] tabular-nums">
          {sources.map(([source, part]) => (
            <div key={source} className="flex flex-col gap-0.5">
              <dt className="flex items-center gap-1.5 text-muted-foreground">
                <Swatch source={source} className="size-2" />
                {source}
              </dt>
              <dd>
                <span className="font-bold text-danger">{formatPercent(share(part.idle.total, part.total))}</span>{' '}
                <span className="text-muted-foreground">mengendap</span>
              </dd>
              <dd>
                <span className="font-bold text-warning">{formatPercent(share(part.small.users, part.users))}</span>{' '}
                <span className="text-muted-foreground">{'user < 5rb'}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}

      <p className="mt-auto pt-1 text-[11px] text-muted-foreground text-pretty">
        # aktivitas = order atau topup terakhir. data agregat dari DB, tidak ada data per user yang keluar.
      </p>
    </Panel>
  )
}
