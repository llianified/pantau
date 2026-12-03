import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { KasView } from '@/components/kas/kas-view'
import { ViewerProvider } from '@/components/viewer-context'
import { isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockCashChecks } from '@/lib/mock-cash-checks'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Pencocokan Kas',
  robots: { index: false, follow: false },
}

/** Owner-only page, so there is no `?as=partner` view; saves stay in memory and never reach the database. */
export default function DevKasPage() {
  if (!isDevPreviewEnabled()) notFound()

  return (
    <ViewerProvider role="owner">
      <KasView initial={createMockCashChecks()} initialError={null} endpoint="/api/dev/kas" preview />
    </ViewerProvider>
  )
}
