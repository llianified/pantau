export const PARTNER_HOME = '/bagi-hasil'

/**
 * Operational pages a partner may open. The gaji page (salary and the manager's own deficit payoff) stays owner-only,
 * so it and its API are missing here on purpose.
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
  '/api/bagi-hasil',
])

export function isPartnerPath(pathname: string) {
  return PARTNER_PATHS.has(pathname)
}
