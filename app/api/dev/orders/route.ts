import { type NextRequest, NextResponse } from 'next/server'
import { isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockOrderFeed } from '@/lib/mock-orders'
import { parseFeedQuery } from '@/lib/order-types'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const feed = createMockOrderFeed(parseFeedQuery(request.nextUrl.searchParams))
  return NextResponse.json(feed, { headers: { 'Cache-Control': 'no-store' } })
}
