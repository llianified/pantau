'use client'

import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { useRef, useState } from 'react'
import useSWR from 'swr'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { useMediaQuery } from '@/components/orders/touch'
import { TopupFilters } from '@/components/topups/topup-filters'
import { TopupList } from '@/components/topups/topup-list'
import { TopupMiniSummary, TopupSummaryBar } from '@/components/topups/topup-summary'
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
  const [detailOpen, setDetailOpen] = useState(false)
  const [feedScrolled, setFeedScrolled] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const cramped = useMediaQuery('(max-width: 1023px), (max-height: 760px)')
  const foldSummary = cramped && (detailOpen || feedScrolled)
  const useInitial = isDefaultTopupQuery(query) && initial !== null

  function changeQuery(next: TopupQuery) {
    setQuery(next)
    // The list remounts for a new filter at its top, which closes any open top-up.
    setDetailOpen(false)
    setFeedScrolled(false)
  }

  function scrollFeedToTop() {
    mainRef.current?.querySelector('[data-scroller]')?.scrollTo({ top: 0, behavior: 'smooth' })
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
      <main ref={mainRef} className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-3 overflow-hidden p-3 sm:p-4 lg:max-w-7xl">
        <DashboardHeader
          generatedAt={data?.generatedAt}
          refreshing={isValidating}
          hasError={Boolean(error) || sourceErrors.length > 0}
          refreshSeconds={REFRESH_MS / 1000}
          preview={preview}
          page="topup"
          title="Topup Live"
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
            {/* On small screens the summary folds away while a top-up is open, handing its height to the details. */}
            <motion.div
              className="shrink-0 overflow-hidden"
              initial={false}
              animate={
                foldSummary ? { height: 0, opacity: 0, marginBottom: -12 } : { height: 'auto', opacity: 1, marginBottom: 0 }
              }
              transition={{ type: 'spring', duration: 0.5, bounce: 0 }}
              inert={foldSummary}
            >
              <TopupSummaryBar summary={data.summary} masked={data.amountsHidden} />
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
                  <TopupMiniSummary summary={data.summary} masked={data.amountsHidden} onExpand={scrollFeedToTop} />
                </motion.div>
              )}
            </AnimatePresence>
            <TopupFilters query={query} onChange={changeQuery} summary={data.summary} />
            {/* Remounting per filter keeps a filter switch from replaying every row as a new arrival. */}
            <TopupList
              key={topupQueryString(data.query)}
              topups={data.topups}
              now={data.generatedAt}
              loading={stale}
              filtered={!isDefaultTopupQuery(query)}
              masked={data.amountsHidden}
              onOpenChange={setDetailOpen}
              onScrolledChange={setFeedScrolled}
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
    </MotionConfig>
  )
}
