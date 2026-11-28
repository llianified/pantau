import { type NextRequest, NextResponse } from 'next/server'
import { isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockTopupFeed } from '@/lib/mock-topups'
import { parseTopupQuery } from '@/lib/topup-types'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const feed = createMockTopupFeed(parseTopupQuery(request.nextUrl.searchParams))
  return NextResponse.json(feed, { headers: { 'Cache-Control': 'no-store' } })
}
