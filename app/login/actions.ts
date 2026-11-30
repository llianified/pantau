'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { PARTNER_HOME } from '@/lib/partner-access'
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions, verifyPassword } from '@/lib/session'

export type LoginState = { error: string | null }

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!process.env.DASHBOARD_PASSWORD) {
    return { error: 'DASHBOARD_PASSWORD belum diisi di Vars.' }
  }

  const password = String(formData.get('password') ?? '')
  const role = await verifyPassword(password)
  if (!role) {
    await new Promise((resolve) => setTimeout(resolve, 800))
    return { error: 'Password salah.' }
  }

  const store = await cookies()
  store.set(SESSION_COOKIE, await createSessionToken(role), sessionCookieOptions())
  redirect(role === 'partner' ? PARTNER_HOME : '/')
}

export async function logout() {
  const store = await cookies()
  store.set(SESSION_COOKIE, '', sessionCookieOptions(0))
  redirect('/login')
}
