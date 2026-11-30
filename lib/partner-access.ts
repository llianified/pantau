export const PARTNER_HOME = '/bagi-hasil'
const PARTNER_API = '/api/bagi-hasil'

/** The only page and API a partner session may open. */
export function isPartnerPath(pathname: string) {
  return pathname === PARTNER_HOME || pathname === PARTNER_API
}
