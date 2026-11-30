'use client'

import { MotionConfig } from 'motion/react'
import { useState } from 'react'
import useSWR from 'swr'
import { BalancesCard } from '@/components/dashboard/balances-card'
import { DailyChart } from '@/components/dashboard/daily-chart'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { DashboardTabs, TabPane } from '@/components/dashboard/dashboard-tabs'
import { type HubTabId, hubTabsFor } from '@/components/dashboard/hub-pages'
import { ProjectsCard } from '@/components/dashboard/projects-card'
import { TodayCard } from '@/components/dashboard/today-card'
import { useIsPartner } from '@/components/viewer-context'
import type { Stats } from '@/lib/types'
import { cn } from '@/lib/utils'

const REFRESH_MS = 5_000

async function fetchStats(url: string): Promise<Stats> {
  const res = await fetch(url, { cache: 'no-store' })
  if (res.status === 401) {
    window.location.href = '/login'
    throw new Error('Sesi habis')
  }
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Gagal memuat data')
  return body as Stats
}

export function Dashboard({
  initial,
  initialError,
  endpoint = '/api/stats',
  preview = false,
  initialTab = 'hari-ini',
}: {
  initial: Stats | null
  initialError: string | null
  endpoint?: string
  preview?: boolean
  initialTab?: HubTabId
}) {
  const partner = useIsPartner()
  const tabs = hubTabsFor(partner)
  const [tab, setTab] = useState<HubTabId>(initialTab)
  const { data, error, isValidating } = useSWR(endpoint, fetchStats, {
    refreshInterval: REFRESH_MS,
    fallbackData: initial ?? undefined,
    revalidateOnMount: !initial,
    keepPreviousData: true,
  })

  const errorMessage = error?.message ?? (!data ? initialError : null)

  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-3 overflow-hidden p-3 sm:p-4 lg:max-w-7xl">
        <DashboardHeader
          generatedAt={data?.generatedAt}
          refreshing={isValidating}
          hasError={Boolean(error)}
          refreshSeconds={REFRESH_MS / 1000}
          preview={preview}
          activeTab={tab}
          onSelectTab={setTab}
        />

        {errorMessage && (
          <p role="alert" className="flex shrink-0 items-start gap-2 border border-danger/60 p-2 text-xs">
            <span className="shrink-0 bg-danger px-1.5 py-0.5 font-bold text-background">err</span>
            <span className="line-clamp-2 text-pretty">
              {errorMessage}
              {data && ' — menampilkan data terakhir yang berhasil.'}
            </span>
          </p>
        )}

        {data ? (
          <>
            <div className="min-h-0 flex-1 lg:grid lg:grid-cols-12 lg:grid-rows-2 lg:gap-3">
              {!partner && (
                <>
                  <TabPane id="hari-ini" order={0} active={tab} className="lg:col-span-4 lg:col-start-1 lg:row-start-1">
                    <TodayCard stats={data} />
                  </TabPane>
                  <TabPane id="proyek" order={1} active={tab} className="lg:col-span-5 lg:col-start-5 lg:row-start-1">
                    <ProjectsCard stats={data} />
                  </TabPane>
                </>
              )}
              <TabPane
                id="grafik"
                order={partner ? 0 : 2}
                active={tab}
                className={cn('lg:col-span-9 lg:col-start-1', partner ? 'lg:row-span-2 lg:row-start-1' : 'lg:row-start-2')}
              >
                <DailyChart stats={data} />
              </TabPane>
              <TabPane
                id="saldo"
                order={partner ? 1 : 3}
                active={tab}
                className="lg:col-span-3 lg:col-start-10 lg:row-span-2 lg:row-start-1"
              >
                <BalancesCard stats={data} saldoHref={preview ? '/dev/saldo' : '/saldo'} showUserBalances={!partner} />
              </TabPane>
            </div>
            <DashboardTabs tabs={tabs} active={tab} onChange={setTab} />
          </>
        ) : (
          !errorMessage && (
            <p className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
              <span aria-hidden="true">{'> '}</span>memuat data
              <span aria-hidden="true" className="terminal-cursor ml-1" />
            </p>
          )
        )}
      </main>
    </MotionConfig>
  )
}
