'use client'

import { MotionConfig } from 'motion/react'
import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { ActivityBars } from '@/components/balances/activity-bars'
import { AgeChart } from '@/components/balances/age-chart'
import { BalanceInsights } from '@/components/balances/balance-insights'
import { BalanceMatrix } from '@/components/balances/balance-matrix'
import { BalanceSummaryBar } from '@/components/balances/balance-summary-bar'
import { SourceToggle } from '@/components/balances/source-toggle'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { DashboardTabs, SwipePanes, TabPane } from '@/components/dashboard/dashboard-tabs'
import { selectedSources, summarizeBalances } from '@/lib/balance-summary'
import type { BalanceAnalytics } from '@/lib/balance-types'
import type { SourceFilter } from '@/lib/order-types'

// Idle buckets move in days, not seconds; a minute keeps the page fresh without rescanning wallets constantly.
const REFRESH_MS = 60_000

const TABS = [
  { id: 'aktivitas', label: 'aktivitas' },
  { id: 'umur', label: 'umur' },
  { id: 'matriks', label: 'matriks' },
] as const

type TabId = (typeof TABS)[number]['id']

async function fetchAnalytics(url: string): Promise<BalanceAnalytics> {
  const res = await fetch(url, { cache: 'no-store' })
  if (res.status === 401) {
    window.location.href = '/login'
    throw new Error('Sesi habis')
  }
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Gagal memuat analitik saldo')
  return body as BalanceAnalytics
}

export function BalanceView({
  initial,
  initialError,
  endpoint = '/api/saldo',
  preview = false,
}: {
  initial: BalanceAnalytics | null
  initialError: string | null
  endpoint?: string
  preview?: boolean
}) {
  const [tab, setTab] = useState<TabId>('aktivitas')
  const [source, setSource] = useState<SourceFilter>('semua')

  const { data, error, isValidating } = useSWR(endpoint, fetchAnalytics, {
    refreshInterval: REFRESH_MS,
    fallbackData: initial ?? undefined,
    revalidateOnMount: !initial,
    keepPreviousData: true,
  })

  const summaries = useMemo(() => {
    if (!data) return null
    const sources = selectedSources(source)
    const perSource = source === 'semua' ? { ping: summarizeBalances(data, ['ping']), nokosly: summarizeBalances(data, ['nokosly']) } : {}
    return { summary: summarizeBalances(data, sources), perSource }
  }, [data, source])

  const sourceErrors = data ? Object.values(data.errors) : []
  const errorMessage = error?.message ?? (!data ? initialError : null)

  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-3 overflow-hidden p-3 sm:p-4 lg:max-w-7xl">
        <DashboardHeader
          generatedAt={data?.generatedAt}
          refreshing={isValidating}
          hasError={Boolean(error) || sourceErrors.length > 0}
          refreshSeconds={REFRESH_MS / 1000}
          preview={preview}
          page="saldo"
          title="Analitik Saldo"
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

        {data && summaries ? (
          <>
            <SourceToggle value={source} onChange={setSource} />
            <BalanceSummaryBar summary={summaries.summary} />
            <SwipePanes
              tabs={TABS}
              active={tab}
              onChange={setTab}
              className="min-h-0 flex-1 lg:grid lg:grid-cols-12 lg:grid-rows-2 lg:gap-3"
            >
              <TabPane id="aktivitas" order={0} active={tab} className="lg:col-span-7 lg:row-start-1">
                <ActivityBars summary={summaries.summary} />
              </TabPane>
              <TabPane id="umur" order={1} active={tab} className="lg:col-span-7 lg:row-start-2">
                <AgeChart summary={summaries.summary} />
              </TabPane>
              <TabPane
                id="matriks"
                order={2}
                active={tab}
                className="gap-2 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1"
              >
                <BalanceMatrix summary={summaries.summary} />
                <BalanceInsights summary={summaries.summary} perSource={summaries.perSource} />
              </TabPane>
            </SwipePanes>
            <DashboardTabs tabs={TABS} active={tab} onChange={setTab} label="Bagian analitik saldo" />
          </>
        ) : (
          !errorMessage && (
            <p className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
              <span aria-hidden="true">{'> '}</span>memuat analitik saldo
              <span aria-hidden="true" className="terminal-cursor ml-1" />
            </p>
          )
        )}
      </main>
    </MotionConfig>
  )
}
