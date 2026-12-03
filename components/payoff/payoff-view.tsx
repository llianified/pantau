'use client'

import { MotionConfig } from 'motion/react'
import { useState } from 'react'
import useSWR from 'swr'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { DashboardTabs, SwipePanes, TabPane } from '@/components/dashboard/dashboard-tabs'
import { CashCard } from '@/components/payoff/cash-card'
import { FlowCard } from '@/components/payoff/flow-card'
import { PayoffCard } from '@/components/payoff/payoff-card'
import { SalaryCard } from '@/components/payoff/salary-card'
import { useIsPartner } from '@/components/viewer-context'
import type { Payoff } from '@/lib/payoff-types'

const REFRESH_MS = 10_000

const TABS = [
  { id: 'gaji', label: 'gaji' },
  { id: 'lunas', label: 'pelunasan' },
  { id: 'arus', label: 'arus' },
  { id: 'kas', label: 'kas' },
] as const

type TabId = (typeof TABS)[number]['id']

async function fetchPayoff(url: string): Promise<Payoff> {
  const res = await fetch(url, { cache: 'no-store' })
  if (res.status === 401) {
    window.location.href = '/login'
    throw new Error('Sesi habis')
  }
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Gagal memuat data')
  return body as Payoff
}

export function PayoffView({
  initial,
  initialError,
  endpoint = '/api/posisi',
  preview = false,
}: {
  initial: Payoff | null
  initialError: string | null
  endpoint?: string
  preview?: boolean
}) {
  const partner = useIsPartner()
  // A partner's salary card is all masked, so they open on the deficit instead.
  const [tab, setTab] = useState<TabId>(partner ? 'lunas' : 'gaji')
  const { data, error, isValidating } = useSWR(endpoint, fetchPayoff, {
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
          page="posisi"
          title="Posisi Usaha"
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
              tabs={TABS}
              active={tab}
              onChange={setTab}
              className="min-h-0 flex-1 lg:grid lg:grid-cols-12 lg:grid-rows-2 lg:gap-3"
            >
              <TabPane id="gaji" order={0} active={tab} className="lg:col-span-4 lg:col-start-1 lg:row-start-1">
                <SalaryCard payoff={data} />
              </TabPane>
              <TabPane id="lunas" order={1} active={tab} className="lg:col-span-8 lg:col-start-5 lg:row-start-1">
                <PayoffCard payoff={data} />
              </TabPane>
              <TabPane id="arus" order={2} active={tab} className="lg:col-span-8 lg:col-start-5 lg:row-start-2">
                <FlowCard payoff={data} />
              </TabPane>
              <TabPane id="kas" order={3} active={tab} className="lg:col-span-4 lg:col-start-1 lg:row-start-2">
                <CashCard payoff={data} preview={preview} />
              </TabPane>
            </SwipePanes>
            <DashboardTabs tabs={TABS} active={tab} onChange={setTab} label="Bagian posisi usaha" />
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
