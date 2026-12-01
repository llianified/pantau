import { NextResponse } from 'next/server'
import { isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockPayoff } from '@/lib/mock-payoff'

export const dynamic = 'force-dynamic'

export function GET() {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json(createMockPayoff(), { headers: { 'Cache-Control': 'no-store' } })
}
