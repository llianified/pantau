'use client'

import { MotionConfig } from 'motion/react'
import { useState } from 'react'
import useSWR from 'swr'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { DashboardTabs, TabPane } from '@/components/dashboard/dashboard-tabs'
import { PartnersCard } from '@/components/sharing/partners-card'
import { SummaryCard } from '@/components/sharing/summary-card'
import { WeeksCard } from '@/components/sharing/weeks-card'
import type { ProfitSharing } from '@/lib/profit-sharing-types'

const REFRESH_MS = 30_000

const TABS = [
  { id: 'ringkas', label: 'ringkas' },
  { id: 'partner', label: 'partner' },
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
  if (!res.ok) throw new Error(body.error ?? 'Gagal memuat data')
  return body as ProfitSharing
}

export function SharingView({
  initial,
  initialError,
  endpoint = '/api/bagi-hasil',
  preview = false,
  partner = false,
}: {
  initial: ProfitSharing | null
  initialError: string | null
  endpoint?: string
  preview?: boolean
  partner?: boolean
}) {
  const [tab, setTab] = useState<TabId>('ringkas')
  const { data, error, isValidating } = useSWR(endpoint, fetchSharing, {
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
          page="bagi"
          title="Bagi Hasil"
          command="./bagi-hasil --ping"
          nav={!partner}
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
            # bagi hasil belum diaktifkan di admin Ping (Keuangan → Atur bagi hasil).
          </p>
        ) : data ? (
          <>
            <div className="min-h-0 flex-1 lg:grid lg:grid-cols-12 lg:grid-rows-2 lg:gap-3">
              <TabPane id="ringkas" order={0} active={tab} className="lg:col-span-4 lg:col-start-1 lg:row-span-2">
                <SummaryCard sharing={data} />
              </TabPane>
              <TabPane id="partner" order={1} active={tab} className="lg:col-span-8 lg:col-start-5 lg:row-start-1">
                <PartnersCard sharing={data} />
              </TabPane>
              <TabPane id="minggu" order={2} active={tab} className="lg:col-span-8 lg:col-start-5 lg:row-start-2">
                <WeeksCard sharing={data} />
              </TabPane>
            </div>
            <DashboardTabs tabs={TABS} active={tab} onChange={setTab} label="Bagian bagi hasil" />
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
