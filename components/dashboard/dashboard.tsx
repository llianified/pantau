'use client'

import { MotionConfig } from 'motion/react'
import { useState } from 'react'
import useSWR from 'swr'
import { BalancesCard } from '@/components/dashboard/balances-card'
import { BusyHoursCard } from '@/components/dashboard/busy-hours-card'
import { BuyersCard } from '@/components/dashboard/buyers-card'
import { DailyChart } from '@/components/dashboard/daily-chart'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { DashboardTabs, SwipePanes, TabPane } from '@/components/dashboard/dashboard-tabs'
import { FinanceCard } from '@/components/dashboard/finance-card'
import { type HubTabId, hubTabsFor } from '@/components/dashboard/hub-pages'
import { ProjectsCard } from '@/components/dashboard/projects-card'
import { TodayCard } from '@/components/dashboard/today-card'
import { TiltPanel } from '@/components/motion/tilt-panel'
import { useIsPartner } from '@/components/viewer-context'
import type { Stats } from '@/lib/types'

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
  financeEndpoint = '/api/keuangan',
  busyEndpoint = '/api/jam-ramai',
  buyersEndpoint = '/api/pembeli',
  preview = false,
  initialTab = 'hari-ini',
}: {
  initial: Stats | null
  initialError: string | null
  endpoint?: string
  financeEndpoint?: string
  busyEndpoint?: string
  buyersEndpoint?: string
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
          refreshing={isValidating}
          hasError={Boolean(error)}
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
            <SwipePanes
              tabs={tabs}
              active={tab}
              onChange={setTab}
              // The first two rows fill the screen as before; keuangan and pembeli sit below them and the grid scrolls to them.
              // Those rows are max-content: auto rows would only get the room left over, which is none.
              className="min-h-0 flex-1 lg:grid lg:grid-cols-12 lg:grid-rows-[repeat(2,calc((100%-0.75rem)/2))_max-content_max-content] lg:gap-3 lg:overflow-y-auto"
            >
              <TabPane id="hari-ini" order={0} active={tab} className="lg:col-span-4 lg:col-start-1 lg:row-start-1">
                <TiltPanel maxTilt={7} touch>
                  <TodayCard stats={data} />
                </TiltPanel>
              </TabPane>
              <TabPane id="proyek" order={1} active={tab} className="lg:col-span-5 lg:col-start-5 lg:row-start-1">
                <ProjectsCard stats={data} partner={partner} />
              </TabPane>
              <TabPane id="grafik" order={2} active={tab} className="gap-3 lg:col-span-9 lg:flex-row lg:col-start-1 lg:row-start-2">
                <DailyChart stats={data} />
                <BusyHoursCard endpoint={busyEndpoint} />
              </TabPane>
              <TabPane
                id="saldo"
                order={3}
                active={tab}
                className="lg:col-span-3 lg:col-start-10 lg:row-span-2 lg:row-start-1"
              >
                <BalancesCard stats={data} saldoHref={preview ? '/dev/saldo' : '/saldo'} partner={partner} />
              </TabPane>
              <TabPane id="keuangan" order={4} active={tab} className="lg:col-span-12 lg:col-start-1 lg:row-start-3 lg:h-auto lg:overflow-visible">
                <FinanceCard endpoint={financeEndpoint} partner={partner} />
              </TabPane>
              {/* Owner only: retention reaches back two months, past a partner's 7-day window. */}
              {!partner && (
                <TabPane id="pembeli" order={5} active={tab} className="lg:col-span-12 lg:col-start-1 lg:row-start-4 lg:h-auto lg:overflow-visible">
                  <BuyersCard endpoint={buyersEndpoint} />
                </TabPane>
              )}
            </SwipePanes>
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
