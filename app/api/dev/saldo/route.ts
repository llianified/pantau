import { type NextRequest, NextResponse } from 'next/server'
import { balancesForViewer } from '@/lib/balance-viewer'
import { isDevPreviewEnabled, previewRole } from '@/lib/dev-preview'
import { createMockBalanceAnalytics } from '@/lib/mock-balances'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const role = previewRole(request.nextUrl.searchParams.get('as'))
  return NextResponse.json(balancesForViewer(createMockBalanceAnalytics(), role), { headers: { 'Cache-Control': 'no-store' } })
}
