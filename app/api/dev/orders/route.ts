import { type NextRequest, NextResponse } from 'next/server'
import { isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockOrderFeed } from '@/lib/mock-orders'
import { parseFeedQuery } from '@/lib/order-types'
import { orderFeedForViewer } from '@/lib/order-viewer'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const role = request.nextUrl.searchParams.get('as') === 'partner' ? 'partner' : 'owner'
  const feed = orderFeedForViewer(createMockOrderFeed(parseFeedQuery(request.nextUrl.searchParams)), role)
  return NextResponse.json(feed, { headers: { 'Cache-Control': 'no-store' } })
}
