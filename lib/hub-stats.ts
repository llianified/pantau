import { countOrderIssues } from '@/lib/orders'
import type { Role } from '@/lib/session'
import { getStats, statsForViewer } from '@/lib/stats'
import { countTopupIssues } from '@/lib/topups'
import type { Stats } from '@/lib/types'

/** The hub's stats as `role` may see them, with the issue counts for its alert strip; topups only for the owner. */
export async function getHubStats(role: Role | null): Promise<Stats> {
  const [stats, orderIssues, topupIssues] = await Promise.all([
    getStats(),
    countOrderIssues(),
    role === 'owner' ? countTopupIssues() : null,
  ])
  return statsForViewer({ ...stats, alerts: { orderIssues, topupIssues } }, role)
}
