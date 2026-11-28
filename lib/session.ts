export const SESSION_COOKIE = 'dash_session'
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30

const encoder = new TextEncoder()

async function hmac(data: string) {
  const secret = process.env.DASHBOARD_PASSWORD
  if (!secret) return null
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(`dashboard-session-v1:${secret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(data))
  return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, '0')).join('')
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function createSessionToken() {
  const expiresAt = Date.now() + MAX_AGE_SECONDS * 1000
  const signature = await hmac(`session:${expiresAt}`)
  if (!signature) throw new Error('DASHBOARD_PASSWORD belum diisi')
  return `${expiresAt}.${signature}`
}

export async function verifySessionToken(token: string | undefined) {
  if (!token) return false
  const [expiresAt, signature] = token.split('.')
  if (!expiresAt || !signature || Number(expiresAt) < Date.now()) return false
  const expected = await hmac(`session:${expiresAt}`)
  return expected !== null && safeEqual(signature, expected)
}

export async function verifyPassword(input: string) {
  const password = process.env.DASHBOARD_PASSWORD
  if (!password) return false
  const [a, b] = await Promise.all([hmac(`password:${input}`), hmac(`password:${password}`)])
  return a !== null && b !== null && safeEqual(a, b)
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
