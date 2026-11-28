import { NextResponse } from 'next/server'
import { isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockBalanceAnalytics } from '@/lib/mock-balances'

export const dynamic = 'force-dynamic'

export function GET() {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json(createMockBalanceAnalytics(), { headers: { 'Cache-Control': 'no-store' } })
}
