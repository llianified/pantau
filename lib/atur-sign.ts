import { createHmac } from 'node:crypto'

/** Same scheme the apps verify: HMAC-SHA256 with the shared token over `<unix seconds>.<raw body>`. */
export function signPantauRequest(token: string, timestamp: string, body: string) {
  return createHmac('sha256', token).update(`${timestamp}.`).update(body).digest('hex')
}

export function pantauHeaders(token: string, body: string, now = Date.now()) {
  const timestamp = String(Math.floor(now / 1000))
  return {
    authorization: `Bearer ${token}`,
    'x-pantau-timestamp': timestamp,
    'x-pantau-signature': signPantauRequest(token, timestamp, body),
  }
}
