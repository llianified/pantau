export const PARTNER_HOME = '/bagi-hasil'

/**
 * Pages a partner may open: the hub (margin per day only, no provider spend; see statsForViewer), the order feed without
 * margins, and bagi hasil.
 * Topups, user balances (saldo) and gaji stay owner-only, so they and their APIs are missing here on purpose.
 */
const PARTNER_PATHS = new Set(['/', '/orders', PARTNER_HOME, '/api/stats', '/api/orders', '/api/bagi-hasil'])

export function isPartnerPath(pathname: string) {
  return PARTNER_PATHS.has(pathname)
}
