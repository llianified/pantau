import { type NextRequest, NextResponse } from 'next/server'
import { isDevPreviewEnabled, previewRole } from '@/lib/dev-preview'
import { createMockStats } from '@/lib/mock-stats'
import { statsForViewer } from '@/lib/stats'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const role = previewRole(request.nextUrl.searchParams.get('as'))
  return NextResponse.json(statsForViewer(createMockStats(), role), { headers: { 'Cache-Control': 'no-store' } })
}
