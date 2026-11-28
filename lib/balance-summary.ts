import {
  ACTIVITY_BUCKETS,
  AGE_WEEKS,
  type ActivityId,
  type AgeBin,
  type BalanceAnalytics,
  type BalanceCell,
  IDLE_ACTIVITIES,
  SIZE_BUCKETS,
  type SizeId,
  SMALL_SIZES,
} from '@/lib/balance-types'
import type { OrderSource, SourceFilter } from '@/lib/order-types'

export type Tally = { users: number; total: number }

export type ActivityRow = (typeof ACTIVITY_BUCKETS)[number] & Tally & { sizes: Record<SizeId, Tally> }

export type BalanceSummary = Tally & {
  activities: ActivityRow[]
  sizes: ((typeof SIZE_BUCKETS)[number] & Tally)[]
  ages: AgeBin[]
  active: Tally
  idle: Tally
  small: Tally
  smallIdle: Tally
  never: Tally
  maxCell: number
}

const empty = (): Tally => ({ users: 0, total: 0 })

function add(target: Tally, cell: Tally) {
  target.users += cell.users
  target.total += cell.total
}

export function selectedSources(source: SourceFilter): OrderSource[] {
  return source === 'semua' ? ['ping', 'nokosly'] : [source]
}

export function summarizeBalances(data: BalanceAnalytics, sources: OrderSource[]): BalanceSummary {
  const cells: BalanceCell[] = []
  const ageMap = new Map<number, AgeBin>()
  for (const source of sources) {
    const part = data.sources[source]
    if (!part) continue
    cells.push(...part.cells)
    for (const bin of part.ages) {
      const merged = ageMap.get(bin.week) ?? { week: bin.week, users: 0, total: 0, small: 0 }
      merged.users += bin.users
      merged.total += bin.total
      merged.small += bin.small
      ageMap.set(bin.week, merged)
    }
  }

  const activities: ActivityRow[] = ACTIVITY_BUCKETS.map((bucket) => ({
    ...bucket,
    ...empty(),
    sizes: Object.fromEntries(SIZE_BUCKETS.map((s) => [s.id, empty()])) as Record<SizeId, Tally>,
  }))
  const byActivity = new Map<ActivityId, ActivityRow>(activities.map((row) => [row.id, row]))
  const sizes = SIZE_BUCKETS.map((bucket) => ({ ...bucket, ...empty() }))
  const bySize = new Map(sizes.map((row) => [row.id, row]))

  const summary: BalanceSummary = {
    ...empty(),
    activities,
    sizes,
    ages: Array.from({ length: AGE_WEEKS + 1 }, (_, week) => ageMap.get(week) ?? { week, users: 0, total: 0, small: 0 }),
    active: empty(),
    idle: empty(),
    small: empty(),
    smallIdle: empty(),
    never: empty(),
    maxCell: 0,
  }

  for (const cell of cells) {
    const row = byActivity.get(cell.activity)
    if (!row) continue
    add(row, cell)
    add(row.sizes[cell.size], cell)
    const size = bySize.get(cell.size)
    if (size) add(size, cell)
    add(summary, cell)

    const isIdle = IDLE_ACTIVITIES.includes(cell.activity)
    const isSmall = SMALL_SIZES.includes(cell.size)
    if (cell.activity === 'aktif') add(summary.active, cell)
    if (cell.activity === 'nihil') add(summary.never, cell)
    if (isIdle) add(summary.idle, cell)
    if (isSmall) add(summary.small, cell)
    if (isIdle && isSmall) add(summary.smallIdle, cell)
  }

  summary.maxCell = Math.max(0, ...activities.flatMap((row) => SIZE_BUCKETS.map((s) => row.sizes[s.id].total)))
  return summary
}

export function share(part: number, whole: number) {
  return whole > 0 ? part / whole : 0
}

export function average(tally: Tally) {
  return tally.users > 0 ? tally.total / tally.users : 0
}

const compactNumber = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })

export function formatCompactIDR(value: number) {
  if (value >= 1_000_000) return `${compactNumber.format(value / 1_000_000)}jt`
  if (value >= 1_000) return `${compactNumber.format(Math.round(value / 100) / 10)}rb`
  return compactNumber.format(Math.round(value))
}

export function formatPercent(fraction: number) {
  return `${compactNumber.format(fraction * 100)}%`
}
