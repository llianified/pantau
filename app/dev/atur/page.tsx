import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AturView } from '@/components/atur/atur-view'
import { ViewerProvider } from '@/components/viewer-context'
import { isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockAturData } from '@/lib/mock-atur'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Atur Setting',
  robots: { index: false, follow: false },
}

/** Owner-only page, so there is no `?as=partner` view; saves stay in memory and never reach ping or nokosly. */
export default function DevAturPage() {
  if (!isDevPreviewEnabled()) notFound()

  return (
    <ViewerProvider role="owner">
      <AturView initial={createMockAturData()} initialError={null} endpoint="/api/dev/atur" preview />
    </ViewerProvider>
  )
}
