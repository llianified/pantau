export const PARTNER_HOME = '/investasi'

/**
 * Pages a partner may open: every page, laid out like the owner's, with the business figures masked. Each page's API
 * strips those figures on the server before they leave it (statsForViewer, orderFeedForViewer, topupFeedForViewer,
 * balancesForViewer, payoffForViewer, sharingForViewer). A new page or API stays owner-only until it is added here
 * together with its own *ForViewer filter.
 */
const PARTNER_PATHS = new Set([
  '/',
  '/orders',
  '/topups',
  '/saldo',
  '/gaji',
  PARTNER_HOME,
  '/api/stats',
  '/api/orders',
  '/api/topups',
  '/api/saldo',
  '/api/gaji',
  '/api/investasi',
])

export function isPartnerPath(pathname: string) {
  return PARTNER_PATHS.has(pathname)
}
