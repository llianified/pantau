import { type NextRequest, NextResponse } from 'next/server'
import { isDevPreviewEnabled, previewRole } from '@/lib/dev-preview'
import { financeForViewer } from '@/lib/finance-viewer'
import { createMockFinance } from '@/lib/mock-finance'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const role = previewRole(request.nextUrl.searchParams.get('as'))
  return NextResponse.json(financeForViewer(createMockFinance(), role), { headers: { 'Cache-Control': 'no-store' } })
}
