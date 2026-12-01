import type { Role } from '@/lib/session'
import type { TopupFeed } from '@/lib/topup-types'

/**
 * A partner sees every top-up like the owner, amounts, bonuses, the day's total and full references included, but
 * without the links into the admin.
 */
export function topupFeedForViewer(feed: TopupFeed, role: Role | null): TopupFeed {
  if (role === 'owner') return feed
  return { ...feed, topups: feed.topups.map((topup) => ({ ...topup, href: null })) }
}
