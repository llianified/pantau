import Link from 'next/link'
import { HUB_PAGES } from '@/components/dashboard/hub-pages'
import { formatRunway } from '@/components/dashboard/provider-health'
import type { HubAlerts, ProviderHealth } from '@/lib/types'
import { cn } from '@/lib/utils'

const itemClass = 'inline-flex items-center gap-1.5 whitespace-nowrap px-1.5 py-1 text-[11px] leading-none font-bold'
const warnClass = cn(itemClass, 'bg-warning text-background')

function pageHref(id: 'order' | 'topup', preview: boolean) {
  const page = HUB_PAGES.find((p) => p.id === id)
  return (preview ? page?.devHref : page?.href) ?? '/'
}

function IssueItem({ label, count, href }: { label: string; count: number | null; href: string }) {
  if (count === 0) return null
  if (count === null) return <span className={cn(itemClass, 'border border-danger text-danger')}>{label} gagal dicek</span>
  return (
    <Link
      href={href}
      className={cn(warnClass, 'transition-opacity hover:opacity-80 focus-visible:ring-1 focus-visible:ring-foreground focus-visible:outline-none')}
    >
      {count.toLocaleString('id-ID')} {label} bermasalah
      <span aria-hidden="true">{'->'}</span>
    </Link>
  )
}

/** One line of what needs a look on the admin panels; quiet when nothing does. Partners get it without topups and amounts. */
export function AlertStrip({
  alerts,
  providers,
  preview,
}: {
  alerts: HubAlerts
  providers: ProviderHealth[]
  preview: boolean
}) {
  const lowRunway = providers.filter((p) => p.lowRunway)
  const lowSuccess = providers.filter((p) => p.lowSuccess)
  const showTopups = alerts.topupIssues !== undefined
  const clear =
    alerts.orderIssues === 0 && (alerts.topupIssues ?? 0) === 0 && lowRunway.length === 0 && lowSuccess.length === 0

  return (
    <section aria-label="Perlu dicek" className="flex shrink-0 flex-wrap items-center gap-1.5 text-xs">
      <span aria-hidden="true" className="text-muted-foreground">
        {'$ cek'}
      </span>
      {clear ? (
        <span className="text-muted-foreground">
          -- aman: order{showTopups && ', topup'}, saldo dan sukses provider normal
        </span>
      ) : (
        <>
          <IssueItem label="order" count={alerts.orderIssues} href={pageHref('order', preview)} />
          {showTopups && <IssueItem label="topup" count={alerts.topupIssues ?? null} href={pageHref('topup', preview)} />}
          {lowRunway.map((p) => (
            <span key={`runway-${p.id}`} className={warnClass}>
              {p.runwayDays == null ? `saldo ${p.name} menipis` : `${p.name} habis ${formatRunway(p.runwayDays)}`}
            </span>
          ))}
          {lowSuccess.map((p) => (
            <span key={`success-${p.id}`} className={warnClass}>
              {p.name} sukses {Math.round((p.done / (p.done + p.failed)) * 100)}% ({p.done + p.failed} order)
            </span>
          ))}
        </>
      )}
    </section>
  )
}
