'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { TopupFilters } from '@/components/topups/topup-filters'
import { TopupList } from '@/components/topups/topup-list'
import { TopupSummaryBar } from '@/components/topups/topup-summary'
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
  const useInitial = isDefaultTopupQuery(query) && initial !== null

  const { data, error, isValidating } = useSWR(`${endpoint}?${topupQueryString(query)}`, fetchFeed, {
    refreshInterval: REFRESH_MS,
    fallbackData: useInitial ? initial : undefined,
    revalidateOnMount: !useInitial,
    keepPreviousData: true,
  })

  const sourceErrors = data ? Object.values(data.errors) : []
  const errorMessage = error?.message ?? (!data ? initialError : null)
  const stale = data !== undefined && (data.query.status !== query.status || data.query.source !== query.source)

  return (
    <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-3 overflow-hidden p-3 sm:p-4 lg:max-w-7xl">
      <DashboardHeader
        generatedAt={data?.generatedAt}
        refreshing={isValidating}
        hasError={Boolean(error) || sourceErrors.length > 0}
        refreshSeconds={REFRESH_MS / 1000}
        preview={preview}
        page="topup"
        title="Topup Live"
        command="./topups --tail"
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
          <TopupSummaryBar summary={data.summary} />
          <TopupFilters query={query} onChange={setQuery} summary={data.summary} />
          <TopupList topups={data.topups} loading={stale} filtered={!isDefaultTopupQuery(query)} />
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
  )
}
