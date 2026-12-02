import { type NextRequest, NextResponse } from 'next/server'
import { buyersForViewer } from '@/lib/buyers'
import { isDevPreviewEnabled, previewRole } from '@/lib/dev-preview'
import { createMockBuyers } from '@/lib/mock-buyers'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const role = previewRole(request.nextUrl.searchParams.get('as'))
  return NextResponse.json(buyersForViewer(createMockBuyers(), role), { headers: { 'Cache-Control': 'no-store' } })
}
