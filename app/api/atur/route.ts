import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { getAturData } from '@/lib/atur'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'

export const dynamic = 'force-dynamic'

/** Owner-only, like the page: atur is not in the partner allowlist, and this check holds even if the proxy changes. */
export async function GET() {
  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  if (!role) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (role !== 'owner') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  if (!process.env.PANTAU_DATABASE_URL) {
    return NextResponse.json({ error: 'Sumber data belum diatur: isi PANTAU_DATABASE_URL' }, { status: 503 })
  }

  try {
    return NextResponse.json(await getAturData(), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[atur] failed:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Gagal memuat data' }, { status: 500 })
  }
}
