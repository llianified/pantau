import { hideIdentity, withinPartnerHistory } from '@/lib/partner-access'
import type { Role } from '@/lib/session'
import type { TopupFeed } from '@/lib/topup-types'

/**
 * A partner sees every top-up of the last PARTNER_HISTORY_DAYS like the owner, except the rupiah paid and credited:
 * those never leave the server for them, matching keuangan's konversi topup panel. Counts, statuses, bonuses and full
 * references stay; the buyer's account, the links into the admin and any older top-up go.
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
    topups: feed.topups
      .filter((topup) => withinPartnerHistory(topup.createdAt, feed.generatedAt))
      .map((topup) => ({ ...topup, user: hideIdentity(topup.user), paid: 0, credited: 0, href: null })),
  }
}
