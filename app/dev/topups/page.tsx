import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { TopupFeedView } from '@/components/topups/topup-feed'
import { DEV_PREVIEW_API_PREFIX, isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockTopupFeed } from '@/lib/mock-topups'
import { DEFAULT_TOPUP_QUERY } from '@/lib/topup-types'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Topup live',
  robots: { index: false, follow: false },
}

export default function DevTopupsPage() {
  if (!isDevPreviewEnabled()) notFound()

  return (
    <TopupFeedView
      initial={createMockTopupFeed(DEFAULT_TOPUP_QUERY)}
      initialError={null}
      endpoint={`${DEV_PREVIEW_API_PREFIX}topups`}
      preview
    />
  )
}
