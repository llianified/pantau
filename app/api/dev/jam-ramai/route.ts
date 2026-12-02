import { type NextRequest, NextResponse } from 'next/server'
import { busyHoursForViewer } from '@/lib/busy-hours'
import { isDevPreviewEnabled, previewRole } from '@/lib/dev-preview'
import { createMockBusyHours } from '@/lib/mock-busy-hours'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  if (!isDevPreviewEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const role = previewRole(request.nextUrl.searchParams.get('as'))
  return NextResponse.json(busyHoursForViewer(createMockBusyHours(), role), { headers: { 'Cache-Control': 'no-store' } })
}
