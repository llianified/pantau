import { NextResponse } from 'next/server'
import { isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockProfitSharing } from '@/lib/mock-profit-sharing'

export const dynamic = 'force-dynamic'

export function GET() {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json(createMockProfitSharing(), { headers: { 'Cache-Control': 'no-store' } })
}
