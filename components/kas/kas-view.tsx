'use client'

import { MotionConfig } from 'motion/react'
import { useState } from 'react'
import useSWR from 'swr'
import { addCashCheck, type CashCheckFormState, deleteCashCheck } from '@/app/kas/actions'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { DashboardTabs, SwipePanes, TabPane } from '@/components/dashboard/dashboard-tabs'
import { CheckForm } from '@/components/kas/check-form'
import { CheckHistory } from '@/components/kas/check-history'
import { cleanNote, parseRupiahInput } from '@/lib/cash-check-calc'
import type { CashCheck, CashChecks } from '@/lib/cash-check-types'

const REFRESH_MS = 10_000

const TABS = [
  { id: 'cocokkan', label: 'cocokkan' },
  { id: 'riwayat', label: 'riwayat' },
] as const

type TabId = (typeof TABS)[number]['id']

async function fetchCashChecks(url: string): Promise<CashChecks> {
  const res = await fetch(url, { cache: 'no-store' })
  if (res.status === 401) {
    window.location.href = '/login'
    throw new Error('Sesi habis')
  }
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Gagal memuat data')
  return body as CashChecks
}

export function KasView({
  initial,
  initialError,
  endpoint = '/api/kas',
  preview = false,
}: {
  initial: CashChecks | null
  initialError: string | null
  endpoint?: string
  preview?: boolean
}) {
  const [tab, setTab] = useState<TabId>('cocokkan')
  const { data, error, isValidating, mutate } = useSWR(endpoint, fetchCashChecks, {
    // The dev preview keeps its saves in memory only, so a refetch of the mock data would wipe them.
    refreshInterval: preview ? 0 : REFRESH_MS,
    revalidateOnFocus: !preview,
    fallbackData: initial ?? undefined,
    revalidateOnMount: !initial,
    keepPreviousData: true,
  })

  async function save(prev: CashCheckFormState, formData: FormData): Promise<CashCheckFormState> {
    if (!preview) {
      const result = await addCashCheck(prev, formData)
      if (!result.error) await mutate()
      return result
    }
    const actual = parseRupiahInput(String(formData.get('actual') ?? ''))
    if (actual === null || !data) return { error: 'Isi saldo rekening dalam rupiah, misal 11.250.000.', savedId: null }
    const check: CashCheck = {
      id: Math.max(0, ...data.checks.map((c) => c.id)) + 1,
      checkedAt: new Date().toISOString(),
      actual,
      expected: data.expected,
      liabilities: 0,
      providersIdr: 0,
      note: cleanNote(String(formData.get('note') ?? '')),
    }
    await updateLocally((current) => ({ ...current, checks: [check, ...current.checks] }))
    return { error: null, savedId: check.id }
  }

  /** The SWR cache is empty while only `fallbackData` is shown, so the update starts from what is on screen. */
  function updateLocally(change: (current: CashChecks) => CashChecks) {
    return mutate(
      (cached) => {
        const current = cached ?? data
        return current && change(current)
      },
      { revalidate: false },
    )
  }

  async function remove(id: number): Promise<string | null> {
    if (preview) {
      await updateLocally((current) => ({ ...current, checks: current.checks.filter((c) => c.id !== id) }))
      return null
    }
    const result = await deleteCashCheck(id)
    if (!result.error) await mutate()
    return result.error
  }

  const errorMessage = error?.message ?? (!data ? initialError : null)

  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-3 overflow-hidden p-3 sm:p-4 lg:max-w-7xl">
        <DashboardHeader
          refreshing={isValidating}
          hasError={Boolean(error)}
          preview={preview}
          page="kas"
          title="Pencocokan Kas"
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
              className="min-h-0 flex-1 lg:grid lg:grid-cols-12 lg:gap-3"
            >
              <TabPane id="cocokkan" active={tab} className="lg:col-span-5">
                <CheckForm data={data} save={save} />
              </TabPane>
              <TabPane id="riwayat" active={tab} className="lg:col-span-7">
                <CheckHistory data={data} onDelete={remove} />
              </TabPane>
            </SwipePanes>
            <DashboardTabs tabs={TABS} active={tab} onChange={setTab} label="Bagian pencocokan kas" />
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
