'use client'

import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import Link from 'next/link'
import { useRef, useState } from 'react'
import useSWR from 'swr'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { OrderFilters } from '@/components/orders/order-filters'
import { OrderInsights } from '@/components/orders/order-insights'
import { OrderList } from '@/components/orders/order-list'
import { OrderMiniSummary, OrderSummary } from '@/components/orders/order-summary'
import { useMediaQuery } from '@/components/orders/touch'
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
  const [detailOpen, setDetailOpen] = useState(false)
  const [feedScrolled, setFeedScrolled] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const cramped = useMediaQuery('(max-width: 1023px), (max-height: 760px)')
  const foldSummary = cramped && (detailOpen || feedScrolled)
  const useInitial = isDefaultQuery(query) && initial !== null

  function changeQuery(next: FeedQuery) {
    setQuery(next)
    // The list remounts for a new filter at its top, which closes any open order.
    setDetailOpen(false)
    setFeedScrolled(false)
  }

  function scrollFeedToTop() {
    mainRef.current?.querySelector('[data-scroller]')?.scrollTo({ top: 0, behavior: 'smooth' })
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
      <main ref={mainRef} className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-3 overflow-hidden p-3 sm:p-4 lg:max-w-7xl">
        <DashboardHeader
          generatedAt={data?.generatedAt}
          refreshing={isValidating}
          hasError={Boolean(error) || sourceErrors.length > 0}
          refreshSeconds={REFRESH_MS / 1000}
          preview={preview}
          page="order"
          title="Order Live"
        />

        {previewRole && <PreviewRoleSwitch role={previewRole} />}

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
            <motion.div
              className="flex shrink-0 flex-col gap-3 overflow-hidden"
              initial={false}
              animate={
                foldSummary ? { height: 0, opacity: 0, marginBottom: -12 } : { height: 'auto', opacity: 1, marginBottom: 0 }
              }
              transition={{ type: 'spring', duration: 0.5, bounce: 0 }}
              inert={foldSummary}
            >
              <OrderSummary summary={data.summary} />
              <OrderInsights feed={data} />
            </motion.div>
            <AnimatePresence initial={false}>
              {foldSummary && (
                <motion.div
                  key="mini-summary"
                  className="shrink-0 overflow-hidden"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ type: 'spring', duration: 0.5, bounce: 0 }}
                >
                  <OrderMiniSummary summary={data.summary} onExpand={scrollFeedToTop} />
                </motion.div>
              )}
            </AnimatePresence>
            <OrderFilters query={query} onChange={changeQuery} summary={data.summary} />
            {/* Remounting per filter keeps a filter switch from replaying every row as a new arrival. */}
            <OrderList
              key={feedQueryString(data.query)}
              orders={data.orders}
              now={data.generatedAt}
              loading={stale}
              filtered={!isDefaultQuery(query)}
              onOpenChange={setDetailOpen}
              onScrolledChange={setFeedScrolled}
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
    </MotionConfig>
  )
}
