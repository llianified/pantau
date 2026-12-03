'use client'

import { MotionConfig } from 'motion/react'
import { useRef, useState } from 'react'
import useSWR from 'swr'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { FlightProvider, FlightTryButton } from '@/components/motion/flight'
import { TopupFilters } from '@/components/topups/topup-filters'
import { TopupList } from '@/components/topups/topup-list'
import { TopupMiniSummary, TopupSummaryBar } from '@/components/topups/topup-summary'
import { SummaryFold, useSummaryFold } from '@/components/touch/summary-fold'
import {
  DEFAULT_TOPUP_QUERY,
  isDefaultTopupQuery,
  type TopupFeed,
  type TopupQuery,
  topupQueryString,
} from '@/lib/topup-types'

const REFRESH_MS = 10_000

async function fetchFeed(url: string): Promise<TopupFeed> {
  const res = await fetch(url, { cache: 'no-store' })
  if (res.status === 401) {
    window.location.href = '/login'
    throw new Error('Sesi habis')
  }
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Gagal memuat topup')
  return body as TopupFeed
}

export function TopupFeedView({
  initial,
  initialError,
  endpoint = '/api/topups',
  preview = false,
}: {
  initial: TopupFeed | null
  initialError: string | null
  endpoint?: string
  preview?: boolean
}) {
  const [query, setQuery] = useState<TopupQuery>(DEFAULT_TOPUP_QUERY)
  const mainRef = useRef<HTMLElement>(null)
  const fold = useSummaryFold(mainRef)
  const useInitial = isDefaultTopupQuery(query) && initial !== null

  function changeQuery(next: TopupQuery) {
    setQuery(next)
    // The list remounts for a new filter at its top, which closes any open top-up.
    fold.reset()
  }

  const separator = endpoint.includes('?') ? '&' : '?'
  const { data, error, isValidating } = useSWR(`${endpoint}${separator}${topupQueryString(query)}`, fetchFeed, {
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
            page="topup"
            title="Topup Live"
          />

          {preview && (
            <div className="flex shrink-0 justify-end">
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
              {/* On small screens the summary folds away while a top-up is open, handing its height to the details. */}
              <SummaryFold
                folded={fold.folded}
                full={<TopupSummaryBar summary={data.summary} masked={data.amountsHidden} />}
                mini={<TopupMiniSummary summary={data.summary} masked={data.amountsHidden} onExpand={fold.expand} />}
              />
              <TopupFilters query={query} onChange={changeQuery} summary={data.summary} />
              {/* Remounting per filter keeps a filter switch from replaying every row as a new arrival. */}
              <TopupList
                key={topupQueryString(data.query)}
                topups={data.topups}
                now={data.generatedAt}
                loading={stale}
                filtered={!isDefaultTopupQuery(query)}
                masked={data.amountsHidden}
                onOpenChange={fold.onOpenChange}
                onScrolledChange={fold.onScrolledChange}
              />
            </>
          ) : (
            !errorMessage && (
              <p className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
                <span aria-hidden="true">{'> '}</span>memuat topup
                <span aria-hidden="true" className="terminal-cursor ml-1" />
              </p>
            )
          )}
        </main>
      </FlightProvider>
    </MotionConfig>
  )
}
