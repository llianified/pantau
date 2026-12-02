import { type NextRequest, NextResponse } from 'next/server'
import { isDevPreviewEnabled, previewRole } from '@/lib/dev-preview'
import { createMockBuyers } from '@/lib/mock-buyers'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  if (previewRole(request.nextUrl.searchParams.get('as')) !== 'owner') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  return NextResponse.json(createMockBuyers(), { headers: { 'Cache-Control': 'no-store' } })
}
