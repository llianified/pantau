import type postgres from 'postgres'
import { dayInJakarta, weekdayIndex } from '@/lib/busy-hours-calc'
import { BUYER_COHORT_WEEKS, type BuyerCohort, type BuyerPulse, type Buyers } from '@/lib/buyer-types'
import { config } from '@/lib/config'
import { nokoslyDb, pingDb } from '@/lib/db'
import { addDays } from '@/lib/format'
import type { OrderSource } from '@/lib/order-types'
import type { Role } from '@/lib/session'

type CohortRow = { cohort: string; week_offset: number; buyers: number }

/** Each project's completed orders as (user_id, at, margin), with the same margin the hub counts. */
const COMPLETED: Record<OrderSource, (sql: postgres.Sql) => postgres.PendingQuery<postgres.Row[]>> = {
  ping: (sql) => sql`
    select user_id, completed_at as at, (price_idr - provider_cost_usd * fx_rate)::float8 as margin
    from orders where status = 'COMPLETED' and user_id is not null and completed_at is not null`,
  nokosly: (sql) => sql`
    select user_id, coalesce(closed_at, received_at, created_at) as at, (case when refund is null then price - coalesce(cost, 0) else -coalesce(cost, 0) end)::float8 as margin
    from orders where status = 'done' and user_id is not null`,
}

const SOURCES: Record<OrderSource, { db: () => postgres.Sql; label: string }> = {
  ping: { db: pingDb, label: 'Ping' },
  nokosly: { db: nokoslyDb, label: 'Nokosly' },
}

async function loadSource(source: OrderSource, cohortsFrom: Date) {
  const sql = SOURCES[source].db()
  const done = COMPLETED[source](sql)
  const [[pulse], cohorts] = await Promise.all([
    sql<BuyerPulse[]>`
      with done as (${done}),
      firsts as (select user_id, min(at) as first_at from done group by user_id),
      recent as (
        select user_id,
          bool_or(at >= now() - interval '7 days') as now_active,
          bool_or(at < now() - interval '7 days') as prev_active,
          coalesce(sum(margin) filter (where at < now() - interval '7 days'), 0) as prev_margin
        from done where at >= now() - interval '14 days' group by user_id
      ),
      month as (select user_id, sum(margin) as m from done where at >= now() - interval '30 days' group by user_id),
      ranked as (select m, row_number() over (order by m desc) as rn, count(*) over () as n from month)
      select
        (select count(*) filter (where now_active) from recent)::int as "active",
        (select count(*) filter (where prev_active) from recent)::int as "prevActive",
        (select count(*) filter (where first_at >= now() - interval '7 days') from firsts)::int as "newBuyers",
        (select count(*) filter (where prev_active and not now_active) from recent)::int as "lost",
        (select coalesce(sum(prev_margin) filter (where prev_active and not now_active), 0) from recent)::float8 as "lostMargin",
        (select count(*) from ranked)::int as "monthBuyers",
        (select coalesce(sum(m), 0) from ranked)::float8 as "monthMargin",
        (select coalesce(sum(m) filter (where rn <= ceil(n * 0.1)), 0) from ranked)::float8 as "topMargin"`,
    sql<CohortRow[]>`
      with done as (${done}),
      firsts as (select user_id, min(at) as first_at from done group by user_id)
      select to_char(date_trunc('week', f.first_at at time zone ${config.timeZone}), 'YYYY-MM-DD') as cohort,
        ((date_trunc('week', d.at at time zone ${config.timeZone})::date
          - date_trunc('week', f.first_at at time zone ${config.timeZone})::date) / 7)::int as week_offset,
        count(distinct d.user_id)::int as buyers
      from firsts f join done d on d.user_id = f.user_id
      where f.first_at >= ${cohortsFrom}
      group by 1, 2`,
  ])
  return { pulse, cohorts: [...cohorts] }
}

const EMPTY_PULSE: BuyerPulse = {
  active: 0,
  prevActive: 0,
  newBuyers: 0,
  lost: 0,
  lostMargin: 0,
  monthBuyers: 0,
  monthMargin: 0,
  topMargin: 0,
}

/** Mondays (WIB) of the last BUYER_COHORT_WEEKS weeks, oldest first, the current week last. */
export function cohortWeeks(now = new Date()) {
  const today = dayInJakarta(now)
  const thisWeek = addDays(today, -weekdayIndex(today))
  return Array.from({ length: BUYER_COHORT_WEEKS }, (_, i) => addDays(thisWeek, -7 * (BUYER_COHORT_WEEKS - 1 - i)))
}

/** Buyer retention: who keeps buying, who stopped, and how much rides on the biggest buyers. */
export async function getBuyers(now = new Date()): Promise<Buyers> {
  const weeks = cohortWeeks(now)
  const cohortsFrom = new Date(`${weeks[0]}T00:00:00+07:00`)

  const errors: Buyers['errors'] = {}
  const results = await Promise.all(
    (Object.keys(SOURCES) as OrderSource[]).map(async (source) => {
      try {
        return await loadSource(source, cohortsFrom)
      } catch (error) {
        console.error(`[pembeli] ${source} failed:`, error)
        errors[source] = `Gagal baca DB ${SOURCES[source].label}: ${error instanceof Error ? error.message : 'gagal'}`
        return null
      }
    }),
  )
  if (results.every((result) => result === null)) throw new Error(Object.values(errors).join(' · '))

  const pulse = { ...EMPTY_PULSE }
  const cohorts: BuyerCohort[] = weeks.map((week, i) => ({ week, buyers: Array<number>(weeks.length - i).fill(0) }))
  const byWeek = new Map(cohorts.map((cohort) => [cohort.week, cohort]))

  for (const result of results) {
    if (!result) continue
    for (const key of Object.keys(pulse) as (keyof BuyerPulse)[]) pulse[key] += Number(result.pulse?.[key] ?? 0)
    for (const row of result.cohorts) {
      const cohort = byWeek.get(row.cohort)
      if (cohort && row.week_offset >= 0 && row.week_offset < cohort.buyers.length) cohort.buyers[row.week_offset] += row.buyers
    }
  }

  return { generatedAt: now.toISOString(), pulse, topShare: topShareOf(pulse), cohorts, errors }
}

export function topShareOf(pulse: Pick<BuyerPulse, 'monthMargin' | 'topMargin'>) {
  return pulse.monthMargin > 0 ? pulse.topMargin / pulse.monthMargin : null
}

/**
 * A partner sees the pembeli tab by the owner's choice: buyer counts, cohorts and the top 10% share as is, but none of the
 * margin rupiah, which reach back 14 and 30 days, past the partner's window.
 */
export function buyersForViewer(buyers: Buyers, role: Role | null): Buyers {
  if (role === 'owner') return buyers
  return { ...buyers, pulse: { ...buyers.pulse, lostMargin: 0, monthMargin: 0, topMargin: 0 } }
}
