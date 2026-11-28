import { NextResponse } from 'next/server'
import { isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockStats } from '@/lib/mock-stats'

export const dynamic = 'force-dynamic'

export function GET() {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json(createMockStats(), { headers: { 'Cache-Control': 'no-store' } })
}
