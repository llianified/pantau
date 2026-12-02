'use client'

import useSWR from 'swr'
import { Panel } from '@/components/dashboard/panel'
import { Secret } from '@/components/motion/secret'
import type { BuyerCohort, Buyers } from '@/lib/buyer-types'
import { formatDay, formatIDR } from '@/lib/format'
import { cn } from '@/lib/utils'

// Rolling 7-day and weekly figures; a few minutes stale is plenty.
const REFRESH_MS = 5 * 60_000

/** The top 10% bringing in at least this share of the margin means a handful of accounts carry the business. */
const CONCENTRATION_WARN = 0.5

async function fetchBuyers(url: string): Promise<Buyers> {
  const res = await fetch(url, { cache: 'no-store' })
  if (res.status === 401) {
    window.location.href = '/login'
    throw new Error('Sesi habis')
  }
  const body = await res.json()
  if (!res.ok) throw new Error(body.error ?? 'Gagal memuat data')
  return body as Buyers
}

const count = new Intl.NumberFormat('id-ID')

function percent(share: number) {
  return `${Math.round(share * 100)}%`
}

/** "Rp903rb" / "Rp1,2jt": the lost margin only needs its size. */
function shortIDR(value: number) {
  if (Math.abs(value) >= 1_000_000) {
    return `Rp${(value / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })}jt`
  }
  if (Math.abs(value) >= 1_000) return `Rp${Math.round(value / 1_000)}rb`
  return formatIDR(value)
}

function retentionLevel(share: number) {
  if (share >= 0.3) return 'bg-foreground text-background'
  if (share >= 0.15) return 'bg-foreground/55 text-background'
  if (share >= 0.08) return 'bg-foreground/30 text-foreground'
  if (share > 0) return 'bg-foreground/12 text-foreground'
  return 'bg-foreground/5 text-muted-foreground'
}

function Figure({
  label,
  value,
  note,
  warn,
}: {
  label: string
  value: React.ReactNode
  note: React.ReactNode
  warn?: boolean
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 px-2.5 py-2">
      <dt className="truncate text-[11px] text-muted-foreground">{label}</dt>
      <dd className={cn('text-base font-bold tabular-nums', warn && 'text-warning')}>{value}</dd>
      <dd className="text-[11px] leading-snug text-pretty text-muted-foreground">{note}</dd>
    </div>
  )
}

/** Share of the complete cohorts' buyers who came back the week after their first order. */
function weekOneReturn(cohorts: BuyerCohort[]) {
  let first = 0
  let back = 0
  for (const cohort of cohorts) {
    // Week 1 is only final once week 2 has started.
    if (cohort.buyers.length < 3) continue
    first += cohort.buyers[0]
    back += cohort.buyers[1]
  }
  return first > 0 ? back / first : null
}

function CohortTable({ cohorts }: { cohorts: BuyerCohort[] }) {
  const columns = cohorts[0]?.buyers.length ?? 0
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <table className="w-full table-fixed border-separate border-spacing-px text-[10px] tabular-nums @md:text-[11px]">
        <caption className="sr-only">
          Pembeli baru per minggu (Senin, WIB) dan persentase yang order lagi di tiap minggu sesudahnya
        </caption>
        <thead>
          <tr className="text-muted-foreground">
            <th scope="col" className="w-12 p-0 pb-1 text-left font-normal">
              minggu
            </th>
            <th scope="col" className="p-0 pb-1 text-right font-normal">
              baru
            </th>
            {Array.from({ length: columns - 1 }, (_, i) => (
              <th key={i} scope="col" className="p-0 pb-1 text-center font-normal">
                <span aria-hidden="true">+{i + 1}</span>
                <span className="sr-only">minggu ke-{i + 1}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cohorts.map((cohort) => {
            const [size, ...later] = cohort.buyers
            return (
              <tr key={cohort.week}>
                <th scope="row" className="p-0 pr-1 text-left font-normal whitespace-nowrap text-muted-foreground">
                  {formatDay(cohort.week, { day: 'numeric', month: 'short' })}
                </th>
                <td className="p-0 pr-1 text-right font-bold">{count.format(size)}</td>
                {Array.from({ length: columns - 1 }, (_, i) => {
                  if (i >= later.length) return <td key={i} className="p-0" />
                  const share = size > 0 ? later[i] / size : 0
                  // The last cell of each row is the current week, still filling up.
                  const running = i === later.length - 1
                  return (
                    <td key={i} className="h-6 p-0">
                      <span
                        className={cn(
                          'flex size-full items-center justify-center',
                          retentionLevel(share),
                          running && 'outline outline-1 -outline-offset-1 outline-dashed outline-muted-foreground',
                        )}
                      >
                        {percent(share)}
                        {running && <span className="sr-only"> (minggu berjalan)</span>}
                      </span>
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="text-[11px] leading-relaxed text-pretty text-muted-foreground">
        Persen dari pembeli baru minggu itu yang order lagi. Kotak putus-putus = minggu berjalan, masih bertambah.
      </p>
    </div>
  )
}

/**
 * Who keeps buying: buyers this week against last, how many first-timers arrived, how many regulars went quiet and what
 * they used to bring in, how much of the margin rides on the biggest accounts, then weekly cohorts of new buyers and the
 * share of each that came back. Ping and Nokosly together; a partner gets no margin rupiah (buyersForViewer).
 */
export function BuyersCard({ endpoint, partner = false }: { endpoint: string; partner?: boolean }) {
  const { data, error } = useSWR(endpoint, fetchBuyers, { refreshInterval: REFRESH_MS, keepPreviousData: true })
  const sourceErrors = data ? Object.values(data.errors) : []
  const pulse = data?.pulse
  const delta = pulse ? pulse.active - pulse.prevActive : 0
  const topShare = data?.topShare ?? null
  const returnRate = data ? weekOneReturn(data.cohorts) : null

  return (
    <Panel
      id="buyers-title"
      title="Pembeli · retensi"
      bodyClassName="gap-3"
      action={
        returnRate !== null && (
          <span className="text-[11px] text-muted-foreground tabular-nums">
            balik minggu depannya <span className="font-bold text-foreground">{percent(returnRate)}</span>
          </span>
        )
      }
    >
      {error && !data && (
        <p role="alert" className="text-xs text-danger">
          {error.message}
        </p>
      )}
      {sourceErrors.length > 0 && <p className="text-[11px] text-danger">{sourceErrors.join(' · ')}</p>}

      {!pulse || !data ? (
        !error && (
          <p className="text-xs text-muted-foreground">
            <span aria-hidden="true">{'> '}</span>memuat pembeli
            <span aria-hidden="true" className="terminal-cursor ml-1" />
          </p>
        )
      ) : (
        <div className="flex flex-col gap-4 @3xl:flex-row @3xl:items-start">
          <dl className="grid shrink-0 grid-cols-2 border border-dashed border-border @3xl:w-80 [&>div]:border-dashed [&>div]:border-border [&>div:nth-child(-n+2)]:border-b [&>div:nth-child(odd)]:border-r">
            <Figure
              label="aktif 7 hari"
              value={count.format(pulse.active)}
              note={
                <>
                  {delta === 0 ? 'sama' : `${delta > 0 ? '+' : '−'}${count.format(Math.abs(delta))}`} vs 7 hari sebelumnya
                </>
              }
            />
            <Figure
              label="pembeli baru"
              value={count.format(pulse.newBuyers)}
              note={pulse.active > 0 ? `${percent(pulse.newBuyers / pulse.active)} dari yang aktif` : 'order pertama'}
            />
            <Figure
              label="berhenti beli"
              value={count.format(pulse.lost)}
              warn={pulse.lost > pulse.newBuyers}
              note={
                <>
                  dulu bawa {partner ? <Secret /> : shortIDR(pulse.lostMargin)} margin/minggu
                </>
              }
            />
            <Figure
              label="10% teratas"
              value={topShare === null ? '—' : percent(topShare)}
              warn={topShare !== null && topShare >= CONCENTRATION_WARN}
              note={`margin 30 hari dari ${count.format(Math.ceil(pulse.monthBuyers * 0.1))} akun`}
            />
          </dl>
          <div className="min-w-0 flex-1">
            <CohortTable cohorts={data.cohorts} />
          </div>
        </div>
      )}
    </Panel>
  )
}
