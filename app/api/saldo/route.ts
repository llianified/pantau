import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { getBalanceAnalytics } from '@/lib/balances'
import { SESSION_COOKIE, verifySessionToken } from '@/lib/session'
import { missingDatabaseEnv } from '@/lib/sources'

export const dynamic = 'force-dynamic'

export async function GET() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  if (!(await verifySessionToken(token))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const missing = missingDatabaseEnv()
  if (missing.length > 0) {
    return NextResponse.json({ error: `Sumber data belum diatur: isi ${missing.join(' + ')}` }, { status: 503 })
  }

  try {
    const analytics = await getBalanceAnalytics()
    return NextResponse.json(analytics, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[saldo] failed:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Gagal memuat analitik saldo' },
      { status: 500 },
    )
  }
}
