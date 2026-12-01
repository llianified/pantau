export const PARTNER_HOME = '/investasi'

/**
 * Pages a partner may open, laid out like the owner's with some business figures masked. Each page's API strips those
 * figures on the server before they leave it (statsForViewer, orderFeedForViewer, topupFeedForViewer, balancesForViewer,
 * sharingForViewer, which by the owner's choice masks nothing on investasi). Gaji stays owner-only, so it and its API are missing here on purpose. A new page or API stays
 * owner-only until it is added here together with its own *ForViewer filter.
 */
const PARTNER_PATHS = new Set([
  '/',
  '/orders',
  '/topups',
  '/saldo',
  PARTNER_HOME,
  '/api/stats',
  '/api/orders',
  '/api/topups',
  '/api/saldo',
  '/api/investasi',
])

export function isPartnerPath(pathname: string) {
  return PARTNER_PATHS.has(pathname)
}
