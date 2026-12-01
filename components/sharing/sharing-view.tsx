'use client'

import { MotionConfig } from 'motion/react'
import { useState } from 'react'
import useSWR from 'swr'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { DashboardTabs, SwipePanes, TabPane } from '@/components/dashboard/dashboard-tabs'
import { PartnersCard } from '@/components/sharing/partners-card'
import { SummaryCard } from '@/components/sharing/summary-card'
import { WeeksCard } from '@/components/sharing/weeks-card'
import type { ProfitSharing } from '@/lib/profit-sharing-types'

const REFRESH_MS = 30_000

const TABS = [
  { id: 'ringkas', label: 'ringkas' },
  { id: 'partner', label: 'teman' },
  { id: 'minggu', label: 'minggu' },
] as const

type TabId = (typeof TABS)[number]['id']

async function fetchSharing(url: string): Promise<ProfitSharing> {
  const res = await fetch(url, { cache: 'no-store' })
  if (res.status === 401) {
    window.location.href = '/login'
    throw new Error('Sesi habis')
  }
  const body = await res.json()
  if (!res.ok) throw new SharingFetchError(body.error ?? 'Gagal memuat data', Boolean(body.setup))
  return body as ProfitSharing
}

class SharingFetchError extends Error {
  constructor(
    message: string,
    readonly setup: boolean,
  ) {
    super(message)
  }
}

export function SharingView({
  initial,
  initialError,
  endpoint = '/api/investasi',
  preview = false,
  setupError = false,
}: {
  initial: ProfitSharing | null
  initialError: string | null
  endpoint?: string
  preview?: boolean
  setupError?: boolean
}) {
  const [tab, setTab] = useState<TabId>('ringkas')
  // A setup problem only goes away after the config changes and the page is reloaded, so polling would just spam the logs.
  const [blocked, setBlocked] = useState(setupError)
  const { data, error, isValidating } = useSWR(endpoint, fetchSharing, {
    refreshInterval: blocked ? 0 : REFRESH_MS,
    isPaused: () => blocked,
    fallbackData: initial ?? undefined,
    revalidateOnMount: !initial && !blocked,
    keepPreviousData: true,
    onError: (err) => {
      if (err instanceof SharingFetchError && err.setup) setBlocked(true)
    },
    onErrorRetry: (err, _key, _config, revalidate, { retryCount }) => {
      if (err instanceof SharingFetchError && err.setup) return
      if (retryCount >= 5) return
      setTimeout(() => revalidate({ retryCount }), Math.min(30_000, 2_000 * 2 ** retryCount))
    },
  })

  const errorMessage = error?.message ?? (!data ? initialError : null)

  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-3 overflow-hidden p-3 sm:p-4 lg:max-w-7xl">
        <DashboardHeader
          generatedAt={data?.generatedAt}
          refreshing={isValidating}
          hasError={Boolean(error) || Boolean(errorMessage)}
          refreshSeconds={REFRESH_MS / 1000}
          preview={preview}
          page="investasi"
          title="Investasi"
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

        {data && !data.enabled ? (
          <p className="flex flex-1 items-center justify-center border border-dashed border-border p-6 text-center text-sm text-muted-foreground text-pretty">
            # investasi belum diaktifkan di admin Ping (Keuangan → Atur bagi hasil).
          </p>
        ) : data ? (
          <>
            <SwipePanes
              tabs={TABS}
              active={tab}
              onChange={setTab}
              className="min-h-0 flex-1 lg:grid lg:grid-cols-12 lg:grid-rows-2 lg:gap-3"
            >
              <TabPane id="ringkas" order={0} active={tab} className="lg:col-span-4 lg:col-start-1 lg:row-span-2">
                <SummaryCard sharing={data} />
              </TabPane>
              <TabPane id="partner" order={1} active={tab} className="lg:col-span-8 lg:col-start-5 lg:row-start-1">
                <PartnersCard sharing={data} />
              </TabPane>
              <TabPane id="minggu" order={2} active={tab} className="lg:col-span-8 lg:col-start-5 lg:row-start-2">
                <WeeksCard sharing={data} />
              </TabPane>
            </SwipePanes>
            <DashboardTabs tabs={TABS} active={tab} onChange={setTab} label="Bagian investasi" />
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
