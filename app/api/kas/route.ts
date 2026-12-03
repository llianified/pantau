import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { getCashChecks } from '@/lib/cash-checks'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'
import { missingDatabaseEnv } from '@/lib/sources'

export const dynamic = 'force-dynamic'

/** Owner-only, like the page: kas is not in the partner allowlist, and this check holds even if the proxy changes. */
export async function GET() {
  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  if (!role) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (role !== 'owner') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const missing = [...missingDatabaseEnv(), ...(process.env.PANTAU_DATABASE_URL ? [] : ['PANTAU_DATABASE_URL'])]
  if (missing.length > 0) {
    return NextResponse.json({ error: `Sumber data belum diatur: isi ${missing.join(' + ')}` }, { status: 503 })
  }

  try {
    return NextResponse.json(await getCashChecks(), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[kas] failed:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Gagal memuat data' }, { status: 500 })
  }
}
