import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { busyHoursForViewer, getBusyHours } from '@/lib/busy-hours'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function GET() {
  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  if (!role) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    return NextResponse.json(busyHoursForViewer(await getBusyHours(), role), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[jam-ramai] failed:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Gagal memuat data' }, { status: 502 })
  }
}
