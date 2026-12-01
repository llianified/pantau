import type { Role } from '@/lib/session'
import type { FeedTopup, TopupFeed, TopupSummary } from '@/lib/topup-types'

/** "PING-A1B2C3D4" → "PING•••3D4": enough to tell top-ups apart, not enough to look one up. */
export function maskReference(reference: string) {
  if (reference.length <= 7) return `${reference.slice(0, 2)}•••`
  return `${reference.slice(0, 4)}•••${reference.slice(-3)}`
}

function topupForPartner(topup: FeedTopup): FeedTopup {
  return {
    ...topup,
    reference: maskReference(topup.reference),
    paid: 0,
    credited: 0,
    // null still means the source has no per-topup bonus, so the page can tell "none" from "hidden".
    bonus: topup.bonus === null ? null : 0,
    href: null,
  }
}

function summaryForPartner(summary: TopupSummary | null): TopupSummary | null {
  return summary && { ...summary, amount: 0, bonus: summary.bonus === null ? null : 0 }
}

/**
 * A partner sees how many top-ups come in and how they end, never how much money: amounts, bonuses and the day's total
 * stay on the server, and the page shows them masked. References are shortened and admin links dropped.
 */
export function topupFeedForViewer(feed: TopupFeed, role: Role | null): TopupFeed {
  if (role === 'owner') return feed
  return {
    ...feed,
    topups: feed.topups.map(topupForPartner),
    summary: { ping: summaryForPartner(feed.summary.ping), nokosly: summaryForPartner(feed.summary.nokosly) },
  }
}
