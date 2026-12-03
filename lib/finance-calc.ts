import type {
  BonusKind,
  BonusLine,
  FinanceDay,
  FinancePeriod,
  FinancePeriodId,
  FinanceSource,
} from '@/lib/finance-types'

/** Ping's ledger `reference_type` for each ADJUSTMENT source, and Nokosly's ledger `kind` (sent as ref) for its own. */
const BONUS_SOURCES: Record<string, { label: string; kind: BonusKind }> = {
  voucher: { label: 'cashback voucher', kind: 'promo' },
  milestone: { label: 'hadiah milestone', kind: 'promo' },
  top_up_bonus: { label: 'bonus topup', kind: 'promo' },
  referral: { label: 'hadiah referral', kind: 'promo' },
  bingo: { label: 'bingo', kind: 'promo' },
  mission: { label: 'hadiah misi', kind: 'promo' },
  bonus: { label: 'bonus promo', kind: 'promo' },
  admin_adjustment: { label: 'penyesuaian admin', kind: 'koreksi' },
  adjustment: { label: 'penyesuaian admin', kind: 'koreksi' },
}

export type LedgerBonusRow = { type: string; ref: string | null; count: number; amount: number }

function describe(row: LedgerBonusRow): Omit<BonusLine, 'count' | 'amount'> {
  if (row.type === 'REFUND') return { id: 'refund', label: 'refund order', kind: 'koreksi' }
  const known = row.ref ? BONUS_SOURCES[row.ref] : undefined
  // Both apps' admin adjustments share one line, so the combined view adds them up.
  if (known) return { id: known.label === 'penyesuaian admin' ? 'admin_adjustment' : (row.ref as string), ...known }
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
    /** Same as the hub's bersih: margin, minus bonus, plus what topups left after the gateway fee. */
    net: margin - bonusTotal + topups.kept,
    ended,
    conversion: percentOf(topups.paid, ended),
    averageTopup: topups.paid > 0 ? topups.paidAmount / topups.paid : 0,
  }
}

function addPeriods(a: FinancePeriod, b: FinancePeriod): FinancePeriod {
  const lines = new Map<string, BonusLine>()
  for (const line of [...a.bonus, ...b.bonus]) {
    const current = lines.get(line.id)
    lines.set(line.id, current ? { ...current, count: current.count + line.count, amount: current.amount + line.amount } : line)
  }
  const sum = <T extends Record<string, number>>(x: T, y: T) =>
    Object.fromEntries(Object.keys(x).map((key) => [key, x[key] + y[key]])) as T
  return {
    sales: sum(a.sales, b.sales),
    topups: sum(a.topups, b.topups),
    bonus: [...lines.values()].sort((x, y) => (x.kind === y.kind ? y.amount - x.amount : x.kind === 'promo' ? -1 : 1)),
  }
}

function addFinanceDays(a: FinanceDay, b: FinanceDay | undefined): FinanceDay {
  if (!b) return a
  const { day, ...rest } = a
  return { day, ...Object.fromEntries(Object.entries(rest).map(([key, value]) => [key, value + b[key as keyof typeof rest]])) } as FinanceDay
}

/** Both apps added together: every sum and count, bonus lines merged by source, days matched by date. */
export function combineFinance(a: FinanceSource, b: FinanceSource): FinanceSource {
  const periods: FinanceSource['periods'] = {}
  for (const id of Object.keys(a.periods) as FinancePeriodId[]) {
    const x = a.periods[id]
    const y = b.periods[id]
    if (x && y) periods[id] = addPeriods(x, y)
  }
  return {
    periods,
    daily: a.daily.map((day) => addFinanceDays(day, b.daily.find((other) => other.day === day.day))),
    vouchersAvailable: a.vouchersAvailable === null && b.vouchersAvailable === null ? null : (a.vouchersAvailable ?? 0) + (b.vouchersAvailable ?? 0),
  }
}
