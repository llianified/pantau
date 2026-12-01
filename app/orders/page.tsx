import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { OrderFeedView } from '@/components/orders/order-feed'
import { SetupNotice } from '@/components/setup-notice'
import { DEFAULT_FEED_QUERY, type OrderFeed } from '@/lib/order-types'
import { getOrderFeed } from '@/lib/orders'
import { orderFeedForViewer } from '@/lib/order-viewer'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'
import { missingDatabaseEnv } from '@/lib/sources'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Order live — Ping + Nokosly',
  description: 'Feed order gabungan Ping dan Nokosly secara realtime.',
  robots: { index: false, follow: false },
}

export default async function OrdersPage() {
  const missing = missingDatabaseEnv()
  if (missing.length > 0) return <SetupNotice missing={missing} />

  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  let initial: OrderFeed | null = null
  let initialError: string | null = null
  try {
    initial = orderFeedForViewer(await getOrderFeed(DEFAULT_FEED_QUERY), role)
  } catch (error) {
    console.error('[orders page] initial feed failed:', error)
    initialError = error instanceof Error ? error.message : 'Gagal memuat order'
  }

  return <OrderFeedView initial={initial} initialError={initialError} />
}
