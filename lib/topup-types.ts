import { type OrderSource, SOURCE_FILTERS, type SourceFilter } from '@/lib/order-types'

export type TopupStatus = 'menunggu' | 'lunas' | 'batal' | 'gagal'

export const TOPUP_STATUS_FILTERS = ['semua', 'menunggu', 'lunas', 'batal', 'gagal', 'masalah'] as const
export type TopupStatusFilter = (typeof TOPUP_STATUS_FILTERS)[number]

export type TopupQuery = { status: TopupStatusFilter; source: SourceFilter }

export const DEFAULT_TOPUP_QUERY: TopupQuery = { status: 'semua', source: 'semua' }

export const TOPUP_LIMIT = 60

// Issue markers stay on a top-up after it is handled, so "masalah" only looks back a week.
export const TOPUP_ISSUE_DAYS = 7

export type FeedTopup = {
  id: string
  source: OrderSource
  createdAt: string
  paidAt: string | null
  user: string | null
  reference: string
  /** What the customer pays on the QRIS (amount + fee + unique code). */
  paid: number
  /** What lands in the user's balance. */
  credited: number
  /** Ping's tiered top-up bonus; Nokosly has none per top-up. */
  bonus: number | null
  status: TopupStatus
  rawStatus: string
  settledBy: string | null
  issue: string | null
  href: string | null
}

export type TopupSummary = {
  created: number
  paid: number
  amount: number
  bonus: number | null
  pending: number
  issues: number
}

export type TopupFeed = {
  generatedAt: string
  query: TopupQuery
  topups: FeedTopup[]
  summary: Record<OrderSource, TopupSummary | null>
  errors: Partial<Record<OrderSource, string>>
  /** Set for a partner: the server zeroed every paid and credited amount, so the page shows them masked. */
  amountsHidden?: boolean
}

export function parseTopupQuery(params: URLSearchParams): TopupQuery {
  const status = params.get('status')
  const source = params.get('source')
  return {
    status: (TOPUP_STATUS_FILTERS as readonly string[]).includes(status ?? '') ? (status as TopupStatusFilter) : 'semua',
    source: (SOURCE_FILTERS as readonly string[]).includes(source ?? '') ? (source as SourceFilter) : 'semua',
  }
}

export function topupQueryString(query: TopupQuery) {
  return new URLSearchParams({ status: query.status, source: query.source }).toString()
}

export function isDefaultTopupQuery(query: TopupQuery) {
  return query.status === DEFAULT_TOPUP_QUERY.status && query.source === DEFAULT_TOPUP_QUERY.source
}
