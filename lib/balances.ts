import type postgres from 'postgres'
import {
  AGE_WEEKS,
  type ActivityId,
  type AgeBin,
  type BalanceAnalytics,
  type BalanceCell,
  SMALL_BALANCE_BELOW,
  type SizeId,
  type SourceBalances,
} from '@/lib/balance-types'
import { nokoslyDb, pingDb } from '@/lib/db'
import type { OrderSource } from '@/lib/order-types'

type Sql = postgres.Sql

type GroupRow = {
  activity: ActivityId | null
  size: SizeId | null
  week: number | null
  users: number
  total: number
  small: number
  is_cell: boolean
}

/**
 * Buckets every positive wallet by idle days and balance size in one scan.
 * `lastActivity` must yield (balance, last_at) per wallet. Thresholds mirror lib/balance-types.ts.
 */
async function aggregate(sql: Sql, lastActivity: postgres.PendingQuery<postgres.Row[]>): Promise<SourceBalances> {
  const rows = await sql<GroupRow[]>`
    with last_activity as (${lastActivity}),
    idle as (
      select balance,
        case when last_at is null then null
          else greatest(floor(extract(epoch from now() - last_at) / 86400), 0)::int end as idle_days
      from last_activity
    ),
    classified as (
      select balance,
        case
          when idle_days is null then 'nihil'
          when idle_days <= 7 then 'aktif'
          when idle_days <= 30 then 'melambat'
          when idle_days <= 60 then 'pasif'
          else 'dorman'
        end as activity,
        case
          when balance < 1000 then 'receh'
          when balance < 5000 then 'kecil'
          when balance < 25000 then 'sedang'
          when balance < 100000 then 'besar'
          else 'jumbo'
        end as size,
        -- least() ignores nulls, so never-active wallets need an explicit null week.
        case when idle_days is not null then least(idle_days / 7, ${AGE_WEEKS}::int) end as week
      from idle
    )
    select activity, size, week,
      count(*)::int as users,
      sum(balance)::float8 as total,
      coalesce(sum(balance) filter (where balance < ${SMALL_BALANCE_BELOW}::int), 0)::float8 as small,
      grouping(week) = 1 as is_cell
    from classified
    group by grouping sets ((activity, size), (week))`

  const cells: BalanceCell[] = []
  const ages: AgeBin[] = []
  for (const row of rows) {
    if (row.is_cell && row.activity && row.size) {
      cells.push({ activity: row.activity, size: row.size, users: row.users, total: row.total })
    } else if (!row.is_cell && row.week !== null) {
      ages.push({ week: row.week, users: row.users, total: row.total, small: row.small })
    }
  }
  return { cells, ages: ages.sort((a, b) => a.week - b.week) }
}

function loadPingBalances(sql: Sql) {
  return aggregate(
    sql,
    sql`
      select w.balance::float8 as balance, greatest(o.last_at, p.last_at) as last_at
      from wallets w
      left join (select user_id, max(created_at) as last_at from orders group by user_id) o on o.user_id = w.user_id
      left join (select user_id, max(created_at) as last_at from payments group by user_id) p on p.user_id = w.user_id
      where w.balance > 0`,
  )
}

function loadNokoslyBalances(sql: Sql) {
  return aggregate(
    sql,
    sql`
      select w.balance::float8 as balance, greatest(o.last_at, t.last_at) as last_at
      from wallets w
      left join (select user_id, max(created_at) as last_at from orders group by user_id) o on o.user_id = w.user_id
      left join (select user_id, max(created_at) as last_at from topups group by user_id) t on t.user_id = w.user_id
      where w.balance > 0`,
  )
}

const SOURCES = {
  ping: { db: pingDb, load: loadPingBalances, label: 'Ping' },
  nokosly: { db: nokoslyDb, load: loadNokoslyBalances, label: 'Nokosly' },
} as const

export async function getBalanceAnalytics(): Promise<BalanceAnalytics> {
  const sources = {} as BalanceAnalytics['sources']
  const errors: BalanceAnalytics['errors'] = {}

  await Promise.all(
    (Object.keys(SOURCES) as OrderSource[]).map(async (source) => {
      const { db, load, label } = SOURCES[source]
      try {
        sources[source] = await load(db())
      } catch (error) {
        console.error(`[balances] ${source} failed:`, error)
        sources[source] = null
        errors[source] = `Gagal baca DB ${label}: ${error instanceof Error ? error.message : 'gagal'}`
      }
    }),
  )

  return { generatedAt: new Date().toISOString(), sources, errors }
}
