import { cookies } from 'next/headers'
import { type NextRequest, NextResponse } from 'next/server'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'
import { missingDatabaseEnv } from '@/lib/sources'
import { parseTopupQuery } from '@/lib/topup-types'
import { topupFeedForViewer } from '@/lib/topup-viewer'
import { getTopupFeed } from '@/lib/topups'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  if (!role) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const missing = missingDatabaseEnv()
  if (missing.length > 0) {
    return NextResponse.json({ error: `Sumber data belum diatur: isi ${missing.join(' + ')}` }, { status: 503 })
  }

  try {
    const feed = topupFeedForViewer(await getTopupFeed(parseTopupQuery(request.nextUrl.searchParams)), role)
    return NextResponse.json(feed, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[topups] failed:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Gagal memuat topup' }, { status: 500 })
  }
}
