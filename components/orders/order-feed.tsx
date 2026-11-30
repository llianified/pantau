'use client'

import { MotionConfig } from 'motion/react'
import { useState } from 'react'
import useSWR from 'swr'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { OrderFilters } from '@/components/orders/order-filters'
import { OrderList } from '@/components/orders/order-list'
import { OrderSummary } from '@/components/orders/order-summary'
import {
  DEFAULT_FEED_QUERY,
  type FeedQuery,
  feedQueryString,
  isDefaultQuery,
  type OrderFeed,
} from '@/lib/order-types'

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

export function OrderFeedView({
  initial,
  initialError,
  endpoint = '/api/orders',
  preview = false,
}: {
  initial: OrderFeed | null
  initialError: string | null
  endpoint?: string
  preview?: boolean
}) {
  const [query, setQuery] = useState<FeedQuery>(DEFAULT_FEED_QUERY)
  const useInitial = isDefaultQuery(query) && initial !== null

  const { data, error, isValidating } = useSWR(`${endpoint}?${feedQueryString(query)}`, fetchFeed, {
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
      <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-3 overflow-hidden p-3 sm:p-4 lg:max-w-7xl">
        <DashboardHeader
          generatedAt={data?.generatedAt}
          refreshing={isValidating}
          hasError={Boolean(error) || sourceErrors.length > 0}
          refreshSeconds={REFRESH_MS / 1000}
          preview={preview}
          page="order"
          title="Order Live"
        />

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
            <OrderSummary summary={data.summary} />
            <OrderFilters query={query} onChange={setQuery} summary={data.summary} />
            {/* Remounting per filter keeps a filter switch from replaying every row as a new arrival. */}
            <OrderList
              key={feedQueryString(data.query)}
              orders={data.orders}
              now={data.generatedAt}
              loading={stale}
              filtered={!isDefaultQuery(query)}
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
