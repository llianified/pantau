import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { getPayoff } from '@/lib/payoff'
import { payoffForViewer } from '@/lib/payoff-viewer'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'
import { missingDatabaseEnv } from '@/lib/sources'

export const dynamic = 'force-dynamic'

export async function GET() {
  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  if (!role) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const missing = missingDatabaseEnv()
  if (missing.length > 0) {
    return NextResponse.json({ error: `Sumber data belum diatur: isi ${missing.join(' + ')}` }, { status: 503 })
  }

  try {
    const payoff = payoffForViewer(await getPayoff(), role)
    return NextResponse.json(payoff, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[posisi] failed:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Gagal memuat data' },
      { status: 500 },
    )
  }
}
