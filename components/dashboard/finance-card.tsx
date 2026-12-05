'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { FinanceDailyChart } from '@/components/dashboard/finance-daily-chart'
import { BonusPanel, SalesPanel, TopupPanel } from '@/components/dashboard/finance-panels'
import { summarizeFinance } from '@/lib/finance-calc'
import { FINANCE_PERIODS, FINANCE_VIEWS, type Finance, type FinancePeriodId, type FinanceViewId } from '@/lib/finance-types'
import { PARTNER_HISTORY_DAYS } from '@/lib/partner-access'
import { cn } from '@/lib/utils'

// These sums span up to all time, so they refresh slower than the hub's live 5-second figures.
const REFRESH_MS = 30_000

/** A single day has nothing to compare against, so "hari ini" still charts the week it ends. */
function chartDays(periodId: FinancePeriodId) {
  const days = FINANCE_PERIODS.find((period) => period.id === periodId)?.days ?? 7
  return Math.max(7, days)
}

async function fetchFinance(url: string): Promise<Finance> {
  const res = await fetch(url, { cache: 'no-store' })
  if (res.status === 401) {
    window.location.href = '/login'
    throw new Error('Sesi habis')
  }
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Gagal memuat data')
  return body as Finance
}

// The server sends a partner no period beyond their window, so they never get a button for one.
const PARTNER_PERIODS = FINANCE_PERIODS.filter((period) => period.days <= PARTNER_HISTORY_DAYS)

function Switch<Id extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly { id: Id; label: string }[]
  value: Id
  onChange: (id: Id) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-1 border border-border">
      {options.map((period) => {
        const selected = period.id === value
        return (
          <button
            key={period.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(period.id)}
            className={cn(
              'h-8 flex-1 border-r border-border px-2 text-xs transition-colors last:border-r-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-inset pointer-coarse:h-10',
              selected ? 'bg-foreground font-bold text-background' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {period.label}
          </button>
        )
      })}
    </div>
  )
}

export function FinanceCard({ endpoint, partner = false }: { endpoint: string; partner?: boolean }) {
  const [viewId, setViewId] = useState<FinanceViewId>('gabungan')
  const [periodId, setPeriodId] = useState<FinancePeriodId>('7-hari')
  const { data, error } = useSWR(endpoint, fetchFinance, { refreshInterval: REFRESH_MS, keepPreviousData: true })
  const view = data?.views[viewId]
  const period = view?.periods[periodId]
  const summary = period ? summarizeFinance(period) : null
  const label = FINANCE_VIEWS.find((option) => option.id === viewId)?.label ?? viewId

  return (
    <div className="flex flex-1 flex-col gap-2">
      <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
        <Switch label="Sumber keuangan" options={FINANCE_VIEWS} value={viewId} onChange={setViewId} />
        <Switch
          label="Periode keuangan"
          options={partner ? PARTNER_PERIODS : FINANCE_PERIODS}
          value={periodId}
          onChange={setPeriodId}
        />
      </div>

      {error && (
        <p role="alert" className="flex shrink-0 items-start gap-2 border border-danger/60 p-2 text-xs">
          <span className="shrink-0 bg-danger px-1.5 py-0.5 font-bold text-background">err</span>
          <span className="line-clamp-2 text-pretty">
            {error.message}
            {data && ' — menampilkan data terakhir yang berhasil.'}
          </span>
        </p>
      )}

      {data && view && period && summary ? (
        <div className="grid content-start gap-2 lg:grid-cols-3">
          <FinanceDailyChart days={view.daily.slice(-chartDays(periodId))} label={label} partner={partner} />
          <SalesPanel period={period} summary={summary} label={label} />
          <TopupPanel period={period} summary={summary} label={label} cashiFeeRate={data.cashiFeeRate} partner={partner} />
          <BonusPanel period={period} summary={summary} label={label} vouchersAvailable={view.vouchersAvailable} />
        </div>
      ) : (
        !error && (
          <p className="flex flex-1 items-center justify-center py-8 text-sm text-muted-foreground">
            <span aria-hidden="true">{'> '}</span>memuat keuangan
            <span aria-hidden="true" className="terminal-cursor ml-1" />
          </p>
        )
      )}
    </div>
  )
}
