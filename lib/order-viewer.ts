import type { OrderFeed } from '@/lib/order-types'
import type { Role } from '@/lib/session'

/**
 * A partner sees what is ordered and how it went for the customer, but not what the manager pays or earns on it,
 * nor links into the admin; costs and margins never leave the server for them.
 */
export function orderFeedForViewer(feed: OrderFeed, role: Role | null): OrderFeed {
  if (role === 'owner') return feed
  return {
    ...feed,
    orders: feed.orders.map((order) => ({
      ...order,
      margin: null,
      cost: null,
      costUsd: null,
      fxRate: null,
      href: null,
    })),
    summary: {
      ping: feed.summary.ping && { ...feed.summary.ping, margin: 0 },
      nokosly: feed.summary.nokosly && { ...feed.summary.nokosly, margin: 0 },
    },
  }
}
