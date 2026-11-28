import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { OrderFeedView } from '@/components/orders/order-feed'
import { DEV_PREVIEW_API_PREFIX, isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockOrderFeed } from '@/lib/mock-orders'
import { DEFAULT_FEED_QUERY } from '@/lib/order-types'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Order live',
  robots: { index: false, follow: false },
}

export default function DevOrdersPage() {
  if (!isDevPreviewEnabled()) notFound()

  return (
    <OrderFeedView
      initial={createMockOrderFeed(DEFAULT_FEED_QUERY)}
      initialError={null}
      endpoint={`${DEV_PREVIEW_API_PREFIX}orders`}
      preview
    />
  )
}
