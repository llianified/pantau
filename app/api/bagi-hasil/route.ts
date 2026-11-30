import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { getProfitSharing, ProfitSharingSetupError } from '@/lib/profit-sharing'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!(await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    return NextResponse.json(await getProfitSharing(), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof ProfitSharingSetupError) {
      console.warn('[bagi-hasil] setup incomplete:', error.message)
      return NextResponse.json({ error: error.message, setup: true }, { status: 503 })
    }
    console.error('[bagi-hasil] failed:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Gagal memuat data' }, { status: 502 })
  }
}
