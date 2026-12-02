export const PARTNER_HOME = '/investasi'

/**
 * Pages a partner may open, laid out like the owner's with user balance amounts masked. Each page's API strips those
 * figures on the server before they leave it (statsForViewer, orderFeedForViewer, topupFeedForViewer, balancesForViewer,
 * sharingForViewer, which by the owner's choice masks nothing on investasi, and financeForViewer, which masks only the topup amounts on the hub's keuangan tab). Gaji stays owner-only, so it and its API are missing here on purpose. A new page or API stays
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
  '/api/keuangan',
])

export function isPartnerPath(pathname: string) {
  return PARTNER_PATHS.has(pathname)
}
