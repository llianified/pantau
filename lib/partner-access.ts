export const PARTNER_HOME = '/investasi'

/**
 * The furthest back a partner sees on the hub, keuangan, /orders and /topups: 7 days, today included. Each *ForViewer
 * filter drops older days, periods and rows on the server, so nothing beyond this window leaves it for a partner.
 */
export const PARTNER_HISTORY_DAYS = 7

/**
 * Stands in for a buyer's account and number on /orders and /topups for a partner. Even masked (`ab***@gmail.com`,
 * `+6281•••1234`) they still point at a real person, and a partner needs the order, not who placed it. A value that was
 * null stays null, so "belum dapat nomor" still reads the same.
 */
export const HIDDEN_IDENTITY = '—'

export function hideIdentity(value: string | null) {
  return value === null ? null : HIDDEN_IDENTITY
}

/** Whether a row created at `createdAt` falls inside the partner's window, counted back from `now`. */
export function withinPartnerHistory(createdAt: string, now: string | Date) {
  return new Date(createdAt).getTime() >= new Date(now).getTime() - PARTNER_HISTORY_DAYS * 86_400_000
}

/**
 * Pages a partner may open, laid out like the owner's with user balance amounts masked. Each page's API strips those
 * figures on the server before they leave it (statsForViewer, orderFeedForViewer, balancesForViewer, sharingForViewer,
 * which by the owner's choice masks nothing on investasi, payoffForViewer, which masks the cash figures on posisi, and
 * financeForViewer and topupFeedForViewer, which mask the topup rupiah on keuangan and /topups, and buyersForViewer, which
 * drops pembeli's margin rupiah). A new page or API stays
 * owner-only until it is added here together with its own *ForViewer filter.
 */
const PARTNER_PATHS = new Set([
  '/',
  '/orders',
  '/topups',
  '/saldo',
  '/posisi',
  PARTNER_HOME,
  '/api/stats',
  '/api/orders',
  '/api/topups',
  '/api/saldo',
  '/api/posisi',
  '/api/investasi',
  '/api/keuangan',
  // The hub's jam ramai heatmap; busyHoursForViewer cuts it to PARTNER_HISTORY_DAYS.
  '/api/jam-ramai',
  // The hub's pembeli retention, by the owner's choice: counts and cohort shares as is, buyersForViewer drops the margin rupiah.
  '/api/pembeli',
])

export function isPartnerPath(pathname: string) {
  return PARTNER_PATHS.has(pathname)
}
