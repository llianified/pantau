'use client'

import { MotionConfig, useReducedMotion } from 'motion/react'
import dynamic from 'next/dynamic'
import { useState } from 'react'
import { DailyChart } from '@/components/dashboard/daily-chart'
import { Panel, Swatch, Tag } from '@/components/dashboard/panel'
import { TodayCard } from '@/components/dashboard/today-card'
import { FoldDemo } from '@/components/lab/fold-demo'
import { TiltPanel } from '@/components/lab/tilt-panel'
import { formatDay, formatIDR } from '@/lib/format'
import type { Stats } from '@/lib/types'

// WebGL only runs in the browser, and three.js is heavy: load it on this page alone, after hydration.
const DailySkyline = dynamic(() => import('@/components/lab/daily-skyline').then((m) => m.DailySkyline), {
  ssr: false,
  loading: () => (
    <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground">
      memuat webgl<span className="terminal-cursor ml-1" aria-hidden="true" />
    </div>
  ),
})

export function LabView({ stats }: { stats: Stats }) {
  const reduceMotion = useReducedMotion() ?? false
  const [active, setActive] = useState<number | null>(null)
  const [fold, setFold] = useState(true)
  const picked = active !== null ? stats.daily[active] : null

  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col gap-3 p-3 sm:p-4">
        <header className="flex flex-wrap items-baseline justify-between gap-2 border border-border px-3 py-2 sm:px-4">
          <h1 className="text-sm font-bold">
            <span aria-hidden="true" className="text-muted-foreground">
              {'$ '}
            </span>
            pantau lab · 3d
          </h1>
          <p className="text-xs text-muted-foreground">eksperimen dev-only · data mock · komponen asli</p>
        </header>

        <div className="grid flex-1 gap-3 lg:grid-cols-2">
          <Panel
            id="lab-r3f"
            title="a · react three fiber"
            className="min-h-[28rem]"
            action={
              <div className="flex items-center gap-2">
                <Tag tone="info">webgl</Tag>
                <Tag tone="muted">+three.js</Tag>
              </div>
            }
          >
            <p className="text-xs text-pretty text-muted-foreground">
              # margin 14 hari jadi skyline. seret untuk putar, arahkan ke bar untuk rincian.
            </p>
            <div className="flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground tabular-nums">
              {picked ? (
                <>
                  <span className="font-bold text-foreground">
                    {formatDay(picked.day, { day: 'numeric', month: 'short' })}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Swatch source="ping" className="size-2" />
                    {formatIDR(picked.ping)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Swatch source="nokosly" className="size-2" />
                    {formatIDR(picked.nokosly)}
                  </span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <Swatch source="ping" />
                    ping · solid
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Swatch source="nokosly" />
                    nokosly · wireframe
                  </span>
                </>
              )}
            </div>
            <div aria-hidden="true" className="relative flex min-h-80 flex-1 flex-col border border-dashed border-border">
              <DailySkyline
                daily={stats.daily}
                today={stats.today}
                active={active}
                onActiveChange={setActive}
                reduceMotion={reduceMotion}
              />
            </div>
          </Panel>

          <section aria-labelledby="lab-css" className="flex min-h-[28rem] flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border border-border px-3 py-2 sm:px-4">
              <h2 id="lab-css" className="text-xs font-bold">
                <span aria-hidden="true" className="text-muted-foreground">
                  {'> '}
                </span>
                b · css 3d + motion
              </h2>
              <div className="flex items-center gap-2">
                <Tag tone="success">0 kb baru</Tag>
                <Tag tone="muted">dom asli</Tag>
              </div>
            </div>
            <TiltPanel>
              <DailyChart stats={stats} />
            </TiltPanel>
          </section>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <section aria-labelledby="lab-today" className="flex min-h-[26rem] flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border border-border px-3 py-2 sm:px-4">
              <h2 id="lab-today" className="text-xs font-bold">
                <span aria-hidden="true" className="text-muted-foreground">
                  {'> '}
                </span>
                c · kartu hari ini · tilt
              </h2>
              <Tag tone="muted">hero card</Tag>
            </div>
            <TiltPanel maxTilt={7}>
              <TodayCard stats={stats} />
            </TiltPanel>
          </section>

          <Panel
            id="lab-fold"
            title="d · accordion · fold 3d"
            action={
              <button
                type="button"
                aria-pressed={fold}
                onClick={() => setFold((v) => !v)}
                className="border border-border px-2 py-1 text-[11px] font-bold transition-colors hover:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
              >
                {fold ? 'fold: on' : 'fold: off'}
              </button>
            }
          >
            <p className="text-xs text-pretty text-muted-foreground">
              # buka satu baris. detail berayun turun dari header, dipakai order, topup, saldo.
            </p>
            <FoldDemo daily={stats.daily} fold={fold} />
          </Panel>
        </div>
      </main>
    </MotionConfig>
  )
}
