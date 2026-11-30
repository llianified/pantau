'use client'

import { MotionConfig } from 'motion/react'
import { useState } from 'react'
import useSWR from 'swr'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { LiveFeed } from '@/components/sharing/live-feed'
import { NotesCard } from '@/components/sharing/notes-card'
import { PartnersCard } from '@/components/sharing/partners-card'
import { SummaryCard } from '@/components/sharing/summary-card'
import { WeeksCard } from '@/components/sharing/weeks-card'
import type { ProfitSharing } from '@/lib/profit-sharing-types'

const REFRESH_MS = 3_000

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
  endpoint = '/api/bagi-hasil',
  preview = false,
  partner = false,
  setupError = false,
}: {
  initial: ProfitSharing | null
  initialError: string | null
  endpoint?: string
  preview?: boolean
  partner?: boolean
  setupError?: boolean
}) {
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
          page="bagi"
          title="Bagi Hasil"
          command="./bagi-hasil --ping --nokosly"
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
            # Bagi hasil belum dinyalakan. Nyalakan dulu di admin Ping: Keuangan → Atur bagi hasil.
          </p>
        ) : data ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            {/* Mobile reads top to bottom (untung, dibagi, baru masuk, catatan); desktop splits into two columns. */}
            <div className="flex flex-col gap-3 lg:grid lg:grid-cols-12 lg:items-start">
              <div className="contents lg:col-span-5 lg:flex lg:flex-col lg:gap-3">
                <SummaryCard sharing={data} className="order-1" />
                <LiveFeed sharing={data} refreshSeconds={REFRESH_MS / 1000} className="order-3" />
              </div>
              <div className="contents lg:col-span-7 lg:flex lg:flex-col lg:gap-3">
                <PartnersCard sharing={data} className="order-2" />
                <div className="order-4 flex flex-col gap-3">
                  <NotesCard notes={data.notes} />
                  <WeeksCard sharing={data} />
                </div>
              </div>
            </div>
          </div>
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
