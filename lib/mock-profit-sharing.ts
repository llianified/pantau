import { addDays } from '@/lib/format'
import { COMBINED_NOTES } from '@/lib/profit-sharing-notes'
import type { ProfitSharing } from '@/lib/profit-sharing-types'

const WEEKLY_PROFIT = [
  { ping: 412_300, nokosly: 251_800 },
  { ping: 588_900, nokosly: 318_400 },
  { ping: -96_400, nokosly: 142_100 },
  { ping: 731_250, nokosly: 402_600 },
  { ping: 655_800, nokosly: 453_832 },
]
const RUNNING_PROFIT = { ping: 284_600, nokosly: 23_339 }
const SPLIT = [
  { id: 'owner', name: 'Pengelola', manager: true, capitalUsd: 45, sharePercent: 90, paid: 0 },
  { id: 'partner-1', name: 'Teman', manager: false, capitalUsd: 5, sharePercent: 10, paid: 150_000 },
]

function mondayOf(now: Date) {
  const local = new Date(now.getTime() + 7 * 3_600_000)
  const day = local.toISOString().slice(0, 10)
  return addDays(day, -((local.getUTCDay() + 6) % 7))
}

export function createMockProfitSharing(now = new Date()): ProfitSharing {
  const currentWeek = mondayOf(now)
  const firstWeek = addDays(currentWeek, -7 * WEEKLY_PROFIT.length)
  let cumulative = 0
  const weeks = WEEKLY_PROFIT.map((source, index) => {
    const profit = source.ping + source.nokosly
    cumulative += profit
    return { week: addDays(firstWeek, index * 7), current: false, ...source, profit, cumulative }
  })
  const running = RUNNING_PROFIT.ping + RUNNING_PROFIT.nokosly
  cumulative += running
  weeks.push({ week: currentWeek, current: true, ...RUNNING_PROFIT, profit: running, cumulative })

  const shared = Math.max(cumulative, 0)
  const partners = SPLIT.map((partner) => {
    const share = Math.floor((shared * partner.sharePercent) / 100)
    return {
      ...partner,
      share,
      unpaid: partner.manager ? 0 : share - partner.paid,
      thisWeek: Math.floor((running * partner.sharePercent) / 100),
    }
  })
  const paid = SPLIT.reduce((sum, partner) => sum + partner.paid, 0)
  const sharedTotal = partners.reduce((sum, partner) => sum + partner.share, 0)
  const owedTotal = partners.filter((partner) => !partner.manager).reduce((sum, partner) => sum + partner.share, 0)
  const sumOf = (key: 'ping' | 'nokosly') => WEEKLY_PROFIT.reduce((sum, week) => sum + week[key], RUNNING_PROFIT[key])

  return {
    generatedAt: now.toISOString(),
    enabled: true,
    startDate: firstWeek,
    notes: COMBINED_NOTES,
    completedWeeks: WEEKLY_PROFIT.length,
    totals: {
      profit: cumulative,
      shared: sharedTotal,
      paid,
      unpaid: owedTotal - paid,
      thisWeek: running,
      ping: sumOf('ping'),
      nokosly: sumOf('nokosly'),
    },
    partners,
    weeks,
  }
}
