import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { OrderFeedView } from '@/components/orders/order-feed'
import { ViewerProvider } from '@/components/viewer-context'
import { isDevPreviewEnabled, previewEndpoint, previewRole } from '@/lib/dev-preview'
import { createMockOrderFeed } from '@/lib/mock-orders'
import { DEFAULT_FEED_QUERY } from '@/lib/order-types'
import { orderFeedForViewer } from '@/lib/order-viewer'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Order live',
  robots: { index: false, follow: false },
}

export default async function DevOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string | string[] }>
}) {
  if (!isDevPreviewEnabled()) notFound()
  const role = previewRole((await searchParams).as)

  return (
    <ViewerProvider role={role}>
      <OrderFeedView
        initial={orderFeedForViewer(createMockOrderFeed(DEFAULT_FEED_QUERY), role)}
        initialError={null}
        endpoint={previewEndpoint('orders', role)}
        preview
        previewRole={role}
      />
    </ViewerProvider>
  )
}
