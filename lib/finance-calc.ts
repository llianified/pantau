import type { BonusKind, BonusLine, FinancePeriod } from '@/lib/finance-types'

/** Ping's ledger `reference_type` for each ADJUSTMENT source the owner runs. */
const BONUS_SOURCES: Record<string, { label: string; kind: BonusKind }> = {
  voucher: { label: 'cashback voucher', kind: 'promo' },
  milestone: { label: 'hadiah milestone', kind: 'promo' },
  top_up_bonus: { label: 'bonus topup', kind: 'promo' },
  referral: { label: 'hadiah referral', kind: 'promo' },
  bingo: { label: 'bingo', kind: 'promo' },
  admin_adjustment: { label: 'penyesuaian admin', kind: 'koreksi' },
}

export type LedgerBonusRow = { type: string; ref: string | null; count: number; amount: number }

function describe(row: LedgerBonusRow): Omit<BonusLine, 'count' | 'amount'> {
  if (row.type === 'REFUND') return { id: 'refund', label: 'refund order', kind: 'koreksi' }
  const known = row.ref ? BONUS_SOURCES[row.ref] : undefined
  if (known) return { id: row.ref as string, ...known }
  // A source Ping added later still counts toward the bonus total, under its raw name until it gets a label here.
  return { id: `lain:${row.ref ?? ''}`, label: row.ref ? row.ref.replaceAll('_', ' ') : 'lainnya', kind: 'koreksi' }
}

/** Groups the ledger's bonus rows into labelled lines: promos first, then corrections, biggest first within each. */
export function bonusLines(rows: LedgerBonusRow[]): BonusLine[] {
  const lines = new Map<string, BonusLine>()
  for (const row of rows) {
    const line = describe(row)
    const current = lines.get(line.id) ?? { ...line, count: 0, amount: 0 }
    lines.set(line.id, { ...current, count: current.count + row.count, amount: current.amount + row.amount })
  }
  return [...lines.values()].sort((a, b) => (a.kind === b.kind ? b.amount - a.amount : a.kind === 'promo' ? -1 : 1))
}

/** Totals a set of ledger bonus rows into promo spend and corrections, using the same labels as the bonus lines. */
export function bonusTotals(rows: LedgerBonusRow[]) {
  let promo = 0
  let correction = 0
  for (const line of bonusLines(rows)) {
    if (line.kind === 'promo') promo += line.amount
    else correction += line.amount
  }
  return { promo, correction }
}

function percentOf(part: number, whole: number) {
  return whole > 0 ? (part / whole) * 100 : null
}

/** The derived figures each keuangan panel shows for one period. Percentages are 0–100, or null with nothing to divide by. */
export function summarizeFinance({ sales, topups, bonus }: FinancePeriod) {
  const margin = sales.revenue - sales.cost
  const promo = bonus.filter((line) => line.kind === 'promo').reduce((sum, line) => sum + line.amount, 0)
  const correction = bonus.filter((line) => line.kind === 'koreksi').reduce((sum, line) => sum + line.amount, 0)
  const bonusTotal = promo + correction
  // Replaced and still-open QRIS have not ended either way, so they stay out of the conversion rate.
  const ended = topups.paid + topups.expired + topups.failed

  return {
    margin,
    marginRate: percentOf(margin, sales.revenue),
    revenuePerOrder: sales.orders > 0 ? sales.revenue / sales.orders : 0,
    promo,
    correction,
    bonusTotal,
    promoRate: percentOf(promo, sales.revenue),
    net: margin - bonusTotal,
    ended,
    conversion: percentOf(topups.paid, ended),
    averageTopup: topups.paidAmount === null ? null : topups.paid > 0 ? topups.paidAmount / topups.paid : 0,
  }
}
