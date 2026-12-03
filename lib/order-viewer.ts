import type { OrderFeed } from '@/lib/order-types'
import { hideIdentity, withinPartnerHistory } from '@/lib/partner-access'
import type { Role } from '@/lib/session'

/**
 * A partner sees every order of the last PARTNER_HISTORY_DAYS with its cost and margin, like the owner, but without the
 * links into the admin or the buyer's account and number. Older orders, which a quiet filter such as gagal or masalah
 * would otherwise reach, stay out.
 */
export function orderFeedForViewer(feed: OrderFeed, role: Role | null): OrderFeed {
  if (role === 'owner') return feed
  return {
    ...feed,
    orders: feed.orders
      .filter((order) => withinPartnerHistory(order.createdAt, feed.generatedAt))
      .map((order) => ({ ...order, user: hideIdentity(order.user), phone: hideIdentity(order.phone), href: null })),
  }
}
