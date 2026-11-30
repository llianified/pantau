import { cookies } from 'next/headers'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'

/** Role of the signed-in session for this request, or null when it is missing or invalid. */
export async function currentRole() {
  return readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
}
