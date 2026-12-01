import { type NextRequest, NextResponse } from 'next/server'
import { isDevPreviewEnabled, previewRole } from '@/lib/dev-preview'
import { createMockProfitSharing } from '@/lib/mock-profit-sharing'
import { sharingForViewer } from '@/lib/profit-sharing'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const role = previewRole(request.nextUrl.searchParams.get('as'))
  return NextResponse.json(sharingForViewer(createMockProfitSharing(), role), { headers: { 'Cache-Control': 'no-store' } })
}
