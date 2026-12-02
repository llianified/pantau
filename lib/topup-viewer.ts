import type { Role } from '@/lib/session'
import type { TopupFeed } from '@/lib/topup-types'

/**
 * A partner sees every top-up like the owner, except the rupiah paid and credited: those never leave the server for
 * them, matching keuangan's konversi topup panel. Counts, statuses, bonuses and full references stay; the links into
 * the admin go.
 */
export function topupFeedForViewer(feed: TopupFeed, role: Role | null): TopupFeed {
  if (role === 'owner') return feed
  const summary = Object.fromEntries(
    Object.entries(feed.summary).map(([source, s]) => [source, s && { ...s, amount: 0 }]),
  ) as TopupFeed['summary']
  return {
    ...feed,
    amountsHidden: true,
    summary,
    topups: feed.topups.map((topup) => ({ ...topup, paid: 0, credited: 0, href: null })),
  }
}
