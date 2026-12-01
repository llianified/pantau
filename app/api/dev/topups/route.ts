import { type NextRequest, NextResponse } from 'next/server'
import { isDevPreviewEnabled, previewRole } from '@/lib/dev-preview'
import { createMockTopupFeed } from '@/lib/mock-topups'
import { parseTopupQuery } from '@/lib/topup-types'
import { topupFeedForViewer } from '@/lib/topup-viewer'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const role = previewRole(request.nextUrl.searchParams.get('as'))
  const feed = topupFeedForViewer(createMockTopupFeed(parseTopupQuery(request.nextUrl.searchParams)), role)
  return NextResponse.json(feed, { headers: { 'Cache-Control': 'no-store' } })
}
