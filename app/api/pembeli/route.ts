import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { getBuyers } from '@/lib/buyers'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'

export const dynamic = 'force-dynamic'

// Owner only: retention reaches back two months, past a partner's 7-day window.
export async function GET() {
  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  if (!role) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (role !== 'owner') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    return NextResponse.json(await getBuyers(), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[pembeli] failed:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Gagal memuat data' }, { status: 502 })
  }
}
