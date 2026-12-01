import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { TopupFeedView } from '@/components/topups/topup-feed'
import { ViewerProvider } from '@/components/viewer-context'
import { isDevPreviewEnabled, previewEndpoint, previewRole } from '@/lib/dev-preview'
import { createMockTopupFeed } from '@/lib/mock-topups'
import { DEFAULT_TOPUP_QUERY } from '@/lib/topup-types'
import { topupFeedForViewer } from '@/lib/topup-viewer'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Topup live',
  robots: { index: false, follow: false },
}

export default async function DevTopupsPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string | string[] }>
}) {
  if (!isDevPreviewEnabled()) notFound()
  const role = previewRole((await searchParams).as)

  return (
    <ViewerProvider role={role}>
      <TopupFeedView
        initial={topupFeedForViewer(createMockTopupFeed(DEFAULT_TOPUP_QUERY), role)}
        initialError={null}
        endpoint={previewEndpoint('topups', role)}
        preview
      />
    </ViewerProvider>
  )
}
