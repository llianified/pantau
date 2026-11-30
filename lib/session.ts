export const SESSION_COOKIE = 'dash_session'
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30
const PARTNER_PREFIX = 'partner'

/** owner sees the whole hub; partner (PARTNER_PASSWORD) sees only the profit split. */
export type Role = 'owner' | 'partner'

const encoder = new TextEncoder()

/** Partner signatures also depend on PARTNER_PASSWORD, so changing it signs every partner out. */
function secretFor(role: Role) {
  const owner = process.env.DASHBOARD_PASSWORD
  if (!owner) return null
  if (role === 'owner') return `dashboard-session-v1:${owner}`
  const partner = process.env.PARTNER_PASSWORD
  return partner ? `partner-session-v1:${owner}:${partner}` : null
}

async function hmac(data: string, role: Role = 'owner') {
  const secret = secretFor(role)
  if (!secret) return null
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ])
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(data))
  return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, '0')).join('')
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function createSessionToken(role: Role = 'owner') {
  const expiresAt = Date.now() + MAX_AGE_SECONDS * 1000
  const signature = await hmac(`session:${expiresAt}`, role)
  if (!signature) throw new Error(role === 'owner' ? 'DASHBOARD_PASSWORD belum diisi' : 'PARTNER_PASSWORD belum diisi')
  return role === 'owner' ? `${expiresAt}.${signature}` : `${PARTNER_PREFIX}.${expiresAt}.${signature}`
}

export async function readSessionRole(token: string | undefined): Promise<Role | null> {
  if (!token) return null
  const parts = token.split('.')
  const role: Role = parts[0] === PARTNER_PREFIX ? 'partner' : 'owner'
  const [expiresAt, signature] = role === 'partner' ? parts.slice(1) : parts
  if (!expiresAt || !signature || Number(expiresAt) < Date.now()) return null
  const expected = await hmac(`session:${expiresAt}`, role)
  return expected !== null && safeEqual(signature, expected) ? role : null
}

/** Owner or partner: for the operational routes both may watch. */
export async function verifyViewerToken(token: string | undefined) {
  return (await readSessionRole(token)) !== null
}

/** True only for the owner, so every existing owner-only route stays closed to partners. */
export async function verifySessionToken(token: string | undefined) {
  return (await readSessionRole(token)) === 'owner'
}

async function matches(input: string, password: string | undefined) {
  if (!password) return false
  const [a, b] = await Promise.all([hmac(`password:${input}`), hmac(`password:${password}`)])
  return a !== null && b !== null && safeEqual(a, b)
}

export async function verifyPassword(input: string): Promise<Role | null> {
  const [owner, partner] = await Promise.all([
    matches(input, process.env.DASHBOARD_PASSWORD),
    matches(input, process.env.PARTNER_PASSWORD),
  ])
  if (owner) return 'owner'
  return partner ? 'partner' : null
}

export function sessionCookieOptions(maxAge = MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: true,
    // The v0 preview runs inside an iframe, which needs SameSite=None; production uses Lax.
    sameSite: process.env.VERCEL_ENV === 'production' ? ('lax' as const) : ('none' as const),
    path: '/',
    maxAge,
  }
}
