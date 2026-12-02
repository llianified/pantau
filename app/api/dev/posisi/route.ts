import { type NextRequest, NextResponse } from 'next/server'
import { isDevPreviewEnabled, previewRole } from '@/lib/dev-preview'
import { createMockPayoff } from '@/lib/mock-payoff'
import { payoffForViewer } from '@/lib/payoff-viewer'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const role = previewRole(request.nextUrl.searchParams.get('as'))
  return NextResponse.json(payoffForViewer(createMockPayoff(), role), { headers: { 'Cache-Control': 'no-store' } })
}
