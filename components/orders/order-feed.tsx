'use client'

import { MotionConfig } from 'motion/react'
import Link from 'next/link'
import { useRef, useState } from 'react'
import useSWR from 'swr'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { FlightProvider, isInView, useFlight } from '@/components/motion/flight'
import { OrderFilters } from '@/components/orders/order-filters'
import { OrderInsights } from '@/components/orders/order-insights'
import { OrderList } from '@/components/orders/order-list'
import { OrderMiniSummary, OrderSummary } from '@/components/orders/order-summary'
import { SummaryFold, useSummaryFold } from '@/components/touch/summary-fold'
import {
  DEFAULT_FEED_QUERY,
  type FeedQuery,
  feedQueryString,
  isDefaultQuery,
  type OrderFeed,
} from '@/lib/order-types'
import type { Role } from '@/lib/session'
import { cn } from '@/lib/utils'

const REFRESH_MS = 10_000

async function fetchFeed(url: string): Promise<OrderFeed> {
  const res = await fetch(url, { cache: 'no-store' })
  if (res.status === 401) {
    window.location.href = '/login'
    throw new Error('Sesi habis')
  }
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Gagal memuat order')
  return body as OrderFeed
}

function PreviewRoleSwitch({ role }: { role: Role }) {
  const options: { role: Role; label: string; href: string }[] = [
    { role: 'owner', label: 'admin', href: '/dev/orders' },
    { role: 'partner', label: 'user', href: '/dev/orders?as=partner' },
  ]
  return (
    <nav aria-label="Pratinjau peran" className="flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground">
      <span>pratinjau sebagai</span>
      <span className="flex border border-dashed border-border">
        {options.map((option) => (
          <Link
            key={option.role}
            href={option.href}
            aria-current={option.role === role ? 'page' : undefined}
            className={cn(
              'flex h-7 items-center px-2.5 pointer-coarse:h-9',
              option.role === role ? 'bg-foreground font-bold text-background' : 'hover:text-foreground',
            )}
          >
            {option.label}
          </Link>
        ))}
      </span>
    </nav>
  )
}

/** Dev preview only: mock orders change every few minutes, so this flies a visible row's status tag on demand. */
function FlightTryButton() {
  const launch = useFlight()
  return (
    <button
      type="button"
      onClick={(event) => {
        const feed = event.currentTarget.closest('main')?.querySelector('[data-scroller]')
        const tags = feed?.querySelectorAll<HTMLElement>('[data-flight-from="status"]') ?? []
        const sources = Array.from(tags).filter(isInView)
        const source = sources[Math.floor(Math.random() * sources.length)]
        if (source) launch?.(source)
      }}
      className="flex h-7 shrink-0 items-center border border-dashed border-border px-2.5 text-[11px] text-muted-foreground hover:border-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground pointer-coarse:h-9"
    >
      coba terbang
    </button>
  )
}

export function OrderFeedView({
  initial,
  initialError,
  endpoint = '/api/orders',
  preview = false,
  previewRole,
}: {
  initial: OrderFeed | null
  initialError: string | null
  endpoint?: string
  preview?: boolean
  /** Dev preview only: shows a switch between the owner (admin) and partner (user) view of the same feed. */
  previewRole?: Role
}) {
  const [query, setQuery] = useState<FeedQuery>(DEFAULT_FEED_QUERY)
  const mainRef = useRef<HTMLElement>(null)
  const fold = useSummaryFold(mainRef)
  const useInitial = isDefaultQuery(query) && initial !== null

  function changeQuery(next: FeedQuery) {
    setQuery(next)
    // The list remounts for a new filter at its top, which closes any open order.
    fold.reset()
  }

  const separator = endpoint.includes('?') ? '&' : '?'

  const { data, error, isValidating } = useSWR(`${endpoint}${separator}${feedQueryString(query)}`, fetchFeed, {
    refreshInterval: REFRESH_MS,
    fallbackData: useInitial ? initial : undefined,
    revalidateOnMount: !useInitial,
    keepPreviousData: true,
  })

  const sourceErrors = data ? Object.values(data.errors) : []
  const errorMessage = error?.message ?? (!data ? initialError : null)
  const stale = data !== undefined && (data.query.status !== query.status || data.query.source !== query.source)

  return (
    <MotionConfig reducedMotion="user">
      <FlightProvider>
        <main ref={mainRef} className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-3 overflow-hidden p-3 sm:p-4 lg:max-w-7xl">
          <DashboardHeader
            refreshing={isValidating}
            hasError={Boolean(error) || sourceErrors.length > 0}
            preview={preview}
            page="order"
            title="Order Live"
          />

          {previewRole && (
            <div className="flex shrink-0 items-center justify-between gap-2">
              <PreviewRoleSwitch role={previewRole} />
              <FlightTryButton />
            </div>
          )}

          {[errorMessage, ...sourceErrors].filter(Boolean).map((message) => (
            <p key={message} role="alert" className="flex shrink-0 items-start gap-2 border border-danger/60 p-2 text-xs">
              <span className="shrink-0 bg-danger px-1.5 py-0.5 font-bold text-background">err</span>
              <span className="line-clamp-2 text-pretty">
                {message}
                {error && data && ' — menampilkan data terakhir yang berhasil.'}
              </span>
            </p>
          ))}

          {data ? (
            <>
              {/* On small screens the summary folds away while an order is open, handing its height to the details. */}
              <SummaryFold
                folded={fold.folded}
                className="flex flex-col gap-3 overflow-hidden"
                full={
                  <>
                    <OrderSummary summary={data.summary} />
                    <OrderInsights feed={data} />
                  </>
                }
                mini={<OrderMiniSummary summary={data.summary} onExpand={fold.expand} />}
              />
              <OrderFilters query={query} onChange={changeQuery} summary={data.summary} />
              {/* Remounting per filter keeps a filter switch from replaying every row as a new arrival. */}
              <OrderList
                key={feedQueryString(data.query)}
                orders={data.orders}
                now={data.generatedAt}
                loading={stale}
                filtered={!isDefaultQuery(query)}
                onOpenChange={fold.onOpenChange}
                onScrolledChange={fold.onScrolledChange}
              />
            </>
          ) : (
            !errorMessage && (
              <p className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
                <span aria-hidden="true">{'> '}</span>memuat order
                <span aria-hidden="true" className="terminal-cursor ml-1" />
              </p>
            )
          )}
        </main>
      </FlightProvider>
    </MotionConfig>
  )
}
