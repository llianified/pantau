'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions, verifyPassword } from '@/lib/session'

export type LoginState = { error: string | null }

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!process.env.DASHBOARD_PASSWORD) {
    return { error: 'DASHBOARD_PASSWORD belum diisi di Vars.' }
  }

  const password = String(formData.get('password') ?? '')
  if (!(await verifyPassword(password))) {
    await new Promise((resolve) => setTimeout(resolve, 800))
    return { error: 'Password salah.' }
  }

  const store = await cookies()
  store.set(SESSION_COOKIE, await createSessionToken(), sessionCookieOptions())
  redirect('/')
}

export async function logout() {
  const store = await cookies()
  store.set(SESSION_COOKIE, '', sessionCookieOptions(0))
  redirect('/login')
}
