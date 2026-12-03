'use client'

import { MotionConfig } from 'motion/react'
import { useState } from 'react'
import useSWR from 'swr'
import { saveSetting } from '@/app/atur/actions'
import { AppSettingsPanel } from '@/components/atur/app-settings-panel'
import { ChangeHistory } from '@/components/atur/change-history'
import { ControlCard } from '@/components/atur/control-card'
import { Collapse } from '@/components/atur/motion-bits'
import { DashboardHeader } from '@/components/dashboard/dashboard-header'
import { DashboardTabs, SwipePanes, TabPane } from '@/components/dashboard/dashboard-tabs'
import type { AturData, SaveSettingInput, SaveSettingResult } from '@/lib/atur-types'

const REFRESH_MS = 30_000

const TABS = [
  { id: 'ping', label: 'ping' },
  { id: 'nokosly', label: 'nokosly' },
  { id: 'riwayat', label: 'riwayat' },
] as const

type TabId = (typeof TABS)[number]['id']

async function fetchAtur(url: string): Promise<AturData> {
  const res = await fetch(url, { cache: 'no-store' })
  if (res.status === 401) {
    window.location.href = '/login'
    throw new Error('Sesi habis')
  }
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Gagal memuat data')
  return body as AturData
}

/** The dev preview's save: applied to what is on screen only, never sent to an app. */
function applyLocally(data: AturData, input: SaveSettingInput, now: string): AturData {
  const target = data.apps.flatMap((app) => (app.app === input.app && app.status === 'ok' ? app.groups : [])).find((g) => g.id === input.group)
  // Same audit shape the server writes: a refresh records the value it ran on, not the empty `{}` it sends.
  const refresh = target?.operation === 'refresh'
  const apps = data.apps.map((app) =>
    app.app !== input.app || app.status !== 'ok'
      ? app
      : {
          ...app,
          groups: app.groups.map((group) =>
            group.id !== input.group
              ? group
              : { ...group, value: group.operation === 'refresh' ? group.value : input.value, updatedAt: now, updatedBy: 'pantau' },
          ),
        },
  )
  const change = {
    id: Math.max(0, ...data.changes.map((c) => c.id)) + 1,
    changedAt: now,
    app: input.app,
    group: input.group,
    before: refresh ? target.value : input.expected,
    after: refresh ? target.value : input.value,
    reason: input.reason || null,
    result: 'ok' as const,
    error: null,
  }
  return { ...data, generatedAt: now, apps, changes: [change, ...data.changes] }
}

export function AturView({
  initial,
  initialError,
  endpoint = '/api/atur',
  preview = false,
}: {
  initial: AturData | null
  initialError: string | null
  endpoint?: string
  preview?: boolean
}) {
  const [tab, setTab] = useState<TabId>('ping')
  const { data, error, isValidating, mutate } = useSWR(endpoint, fetchAtur, {
    // The dev preview keeps its saves in memory only, so a refetch of the mock data would wipe them.
    refreshInterval: preview ? 0 : REFRESH_MS,
    revalidateOnFocus: !preview,
    fallbackData: initial ?? undefined,
    revalidateOnMount: !initial,
    keepPreviousData: true,
  })

  async function save(input: SaveSettingInput): Promise<SaveSettingResult> {
    if (!preview) {
      const result = await saveSetting(input)
      // Also after a failure: a conflict means the app's value moved, and the history gained a `gagal` row.
      await mutate()
      return result
    }
    const now = new Date().toISOString()
    await mutate(
      (cached) => {
        const current = cached ?? data
        return current && applyLocally(current, input, now)
      },
      { revalidate: false },
    )
    return { error: null, value: input.value }
  }

  const errorMessage = error?.message ?? (!data ? initialError : null)
  const labels = new Map(
    (data?.apps ?? []).flatMap((app) => (app.status === 'ok' ? app.groups.map((g) => [`${app.app}:${g.id}`, g.label] as const) : [])),
  )

  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-3 overflow-hidden p-3 sm:p-4 lg:max-w-7xl">
        <DashboardHeader
          refreshing={isValidating}
          hasError={Boolean(error)}
          preview={preview}
          page="atur"
          title="Atur Setting"
        />

        <Collapse show={Boolean(errorMessage)} className="shrink-0">
          <p role="alert" className="flex items-start gap-2 border border-danger/60 p-2 text-xs">
            <span className="shrink-0 bg-danger px-1.5 py-0.5 font-bold text-background">err</span>
            <span className="line-clamp-2 text-pretty">
              {errorMessage}
              {data && ' — menampilkan data terakhir yang berhasil.'}
            </span>
          </p>
        </Collapse>

        {data ? (
          <>
            <SwipePanes
              tabs={TABS}
              active={tab}
              onChange={setTab}
              className="min-h-0 flex-1 lg:grid lg:grid-cols-12 lg:gap-3"
            >
              {data.apps.map((app) => (
                <TabPane key={app.app} id={app.app} active={tab} className="lg:col-span-4">
                  <AppSettingsPanel settings={app} onSave={save} />
                </TabPane>
              ))}
              <TabPane id="riwayat" active={tab} className="gap-3 lg:order-first lg:col-span-4">
                <ControlCard data={data} />
                <ChangeHistory changes={data.changes} labels={labels} />
              </TabPane>
            </SwipePanes>
            <DashboardTabs tabs={TABS} active={tab} onChange={setTab} label="Bagian atur setting" />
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
