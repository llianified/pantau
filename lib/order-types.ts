export type OrderSource = 'ping' | 'nokosly'

export type OrderStatus = 'aktif' | 'kode' | 'selesai' | 'batal' | 'gagal'

export const STATUS_FILTERS = ['semua', 'aktif', 'kode', 'selesai', 'batal', 'gagal', 'masalah'] as const
export type StatusFilter = (typeof STATUS_FILTERS)[number]

/** How a status reads on its tag and filter chip; the rest read as their key. */
export const ORDER_STATUS_LABEL: Partial<Record<StatusFilter, string>> = { kode: 'otp diterima' }

export const orderStatusLabel = (status: StatusFilter) => ORDER_STATUS_LABEL[status] ?? status

/** A received code already counts as done: it goes into the selesai count and the margin, and stays there once completed. */
export const isDoneStatus = (status: OrderStatus) => status === 'selesai' || status === 'kode'

export const SOURCE_FILTERS = ['semua', 'ping', 'nokosly'] as const
export type SourceFilter = (typeof SOURCE_FILTERS)[number]

export type FeedQuery = { status: StatusFilter; source: SourceFilter }

export const DEFAULT_FEED_QUERY: FeedQuery = { status: 'semua', source: 'semua' }

export const FEED_LIMIT = 60

export type FeedOrder = {
  id: string
  source: OrderSource
  createdAt: string
  service: string
  country: string
  countryIso: string | null
  provider: string
  user: string | null
  phone: string | null
  price: number
  margin: number | null
  status: OrderStatus
  rawStatus: string
  issue: string | null
  href: string | null
  /** When the SMS code arrived, if the source records it. */
  codeAt: string | null
  /** How many digits the latest code has; the code itself never leaves the server. Null while no code is kept. */
  codeDigits: number | null
  /** When the order reached its final status (completed, cancelled, expired or failed). */
  closedAt: string | null
  /** When an unanswered order stops waiting for a code. */
  expiresAt: string | null
  /** IDR given back to the customer's wallet for this order. */
  refunded: number
  /** Provider cost in IDR; owner only, null for partners. */
  cost: number | null
  /** Provider cost in USD; owner only. */
  costUsd: number | null
  /** IDR per USD the cost was converted at; owner only. */
  fxRate: number | null
}

export type SourceSummary = {
  orders: number
  done: number
  margin: number
  active: number
  issues: number
}

/** One service's orders created today, Ping and Nokosly together; `margin` counts the completed ones. */
export type ServiceRank = {
  service: string
  done: number
  /** Cancelled, expired or failed. */
  failed: number
  margin: number
  /** Its success rate is below the hub's threshold, once enough of its orders have ended. */
  lowSuccess: boolean
}

/** One country's orders created today, Ping and Nokosly together, ranked like the services. */
export type CountryRank = {
  country: string
  /** Upper-case ISO 3166 alpha-2 code, when either project records one. */
  iso: string | null
  done: number
  failed: number
  margin: number
  lowSuccess: boolean
}

/** One hour of the day in WIB: today's orders created in it, and how many were created in the same hour yesterday. */
export type HourBucket = {
  hour: number
  orders: number
  done: number
  /** Cancelled, expired or failed. */
  failed: number
  yesterday: number
}

/** One provider's WhatsApp orders created today in one project that got a code, and how many codes were not 6 digits. */
export type WaCodeRow = { source: OrderSource; provider: string; codes: number; odd: number }

/** Orders created today so far, against yesterday up to the same time of day. */
export type OrderPace = { today: number; yesterday: number }

export type OrderFeed = {
  generatedAt: string
  query: FeedQuery
  orders: FeedOrder[]
  summary: Record<OrderSource, SourceSummary | null>
  /** Today's best earning services, whatever the filter; empty when no project could be read. */
  services: ServiceRank[]
  /** Today's best earning countries, whatever the filter. */
  countries: CountryRank[]
  /** All 24 hours of today in WIB, whatever the filter. */
  hours: HourBucket[]
  pace: OrderPace
  /** Today's WhatsApp codes per provider, the ones with odd codes first, whatever the filter. */
  waCodes: WaCodeRow[]
  errors: Partial<Record<OrderSource, string>>
}

export function parseFeedQuery(params: URLSearchParams): FeedQuery {
  const status = params.get('status')
  const source = params.get('source')
  return {
    status: (STATUS_FILTERS as readonly string[]).includes(status ?? '') ? (status as StatusFilter) : 'semua',
    source: (SOURCE_FILTERS as readonly string[]).includes(source ?? '') ? (source as SourceFilter) : 'semua',
  }
}

export function feedQueryString(query: FeedQuery) {
  return new URLSearchParams({ status: query.status, source: query.source }).toString()
}

export function isDefaultQuery(query: FeedQuery) {
  return query.status === DEFAULT_FEED_QUERY.status && query.source === DEFAULT_FEED_QUERY.source
}

export function startOfTodayInJakarta(now = new Date()) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now)
  return new Date(`${day}T00:00:00+07:00`)
}
