import { countOrderIssues } from '@/lib/orders'
import type { Role } from '@/lib/session'
import { getStats, statsForViewer } from '@/lib/stats'
import { countTopupIssues } from '@/lib/topups'
import type { Stats } from '@/lib/types'

/** The hub's stats as `role` may see them; the owner also gets the order and topup issue counts for the alert strip. */
export async function getHubStats(role: Role | null): Promise<Stats> {
  if (role !== 'owner') return statsForViewer(await getStats(), role)
  const [stats, orderIssues, topupIssues] = await Promise.all([getStats(), countOrderIssues(), countTopupIssues()])
  return { ...stats, alerts: { orderIssues, topupIssues } }
}
