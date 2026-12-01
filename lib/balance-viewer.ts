import type { BalanceAnalytics, SourceBalances } from '@/lib/balance-types'
import type { Role } from '@/lib/session'

function scaled(part: SourceBalances | null, scale: number): SourceBalances | null {
  return (
    part && {
      cells: part.cells.map((cell) => ({ ...cell, total: cell.total * scale })),
      ages: part.ages.map((bin) => ({ ...bin, total: bin.total * scale, small: bin.small * scale })),
    }
  )
}

/**
 * A partner sees how user balances spread, not how much they hold. Every rupiah amount becomes a share of the grand
 * total over both sources, so each percentage, bar and heat cell on the page stays exact while no amount leaves the
 * server; the page shows the amounts themselves masked. User counts are unchanged.
 */
export function balancesForViewer(data: BalanceAnalytics, role: Role | null): BalanceAnalytics {
  if (role === 'owner') return data
  const grand = [data.sources.ping, data.sources.nokosly].reduce(
    (sum, part) => sum + (part?.cells.reduce((total, cell) => total + cell.total, 0) ?? 0),
    0,
  )
  const scale = grand > 0 ? 1 / grand : 0
  return {
    ...data,
    sources: { ping: scaled(data.sources.ping, scale), nokosly: scaled(data.sources.nokosly, scale) },
  }
}
