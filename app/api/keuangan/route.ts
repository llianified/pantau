import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { getFinance } from '@/lib/finance'
import { financeForViewer } from '@/lib/finance-viewer'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function GET() {
  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  if (!role) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    return NextResponse.json(financeForViewer(await getFinance(), role), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[keuangan] failed:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Gagal memuat data' }, { status: 502 })
  }
}
