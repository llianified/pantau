import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { balancesForViewer } from '@/lib/balance-viewer'
import { getBalanceAnalytics } from '@/lib/balances'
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
    const analytics = balancesForViewer(await getBalanceAnalytics(), role)
    return NextResponse.json(analytics, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[saldo] failed:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Gagal memuat analitik saldo' },
      { status: 500 },
    )
  }
}
