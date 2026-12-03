import { NextResponse } from 'next/server'
import { isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockAturData } from '@/lib/mock-atur'

export const dynamic = 'force-dynamic'

export function GET() {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json(createMockAturData(), { headers: { 'Cache-Control': 'no-store' } })
}
