import type { OrderFeed } from '@/lib/order-types'
import type { Role } from '@/lib/session'

/** A partner sees every order with its cost and margin, like the owner, but without the links into the admin. */
export function orderFeedForViewer(feed: OrderFeed, role: Role | null): OrderFeed {
  if (role === 'owner') return feed
  return { ...feed, orders: feed.orders.map((order) => ({ ...order, href: null })) }
}
