export const PARTNER_HOME = '/'

/** Pages and APIs a partner session may open; each limits its data to PARTNER_SINCE. Gaji and saldo stay owner-only. */
const PARTNER_PATHS = new Set([
  '/',
  '/orders',
  '/topups',
  '/bagi-hasil',
  '/api/stats',
  '/api/orders',
  '/api/topups',
  '/api/bagi-hasil',
])

export function isPartnerPath(pathname: string) {
  return PARTNER_PATHS.has(pathname)
}
