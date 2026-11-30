import { config } from '@/lib/config'
import { addDays } from '@/lib/format'
import { sharingNotes } from '@/lib/profit-sharing-notes'
import type { ProfitSharing } from '@/lib/profit-sharing-types'

const MANAGER_CAPITAL_USD = 45
const POOL_NOW_USD = 29.75
const CAPITAL_USED_USD = 34.53

const WEEKLY_PROFIT = [
  { ping: 412_300, nokosly: 251_800 },
  { ping: 588_900, nokosly: 318_400 },
  { ping: -96_400, nokosly: 142_100 },
  { ping: 731_250, nokosly: 402_600 },
  { ping: 655_800, nokosly: 453_832 },
]
const RUNNING_PROFIT = { ping: 284_600, nokosly: 23_339 }
const FRIENDS = [{ id: 'partner-1', name: 'Teman', capitalUsd: 5, sharePercent: 10, paid: 150_000 }]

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

  const pool = {
    startUsd: MANAGER_CAPITAL_USD + FRIENDS.reduce((total, friend) => total + friend.capitalUsd, 0),
    nowUsd: POOL_NOW_USD,
    checkedAt: new Date(now.getTime() - 12 * 60_000).toISOString(),
    providers: ['VAK-SMS'],
  }

  const partners = FRIENDS.map((friend) => {
    const share = Math.floor((Math.max(cumulative, 0) * friend.sharePercent) / 100)
    return {
      ...friend,
      share,
      unpaid: share - friend.paid,
      thisWeek: Math.floor((Math.max(running, 0) * friend.sharePercent) / 100),
    }
  })
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
  const sumOf = (key: 'ping' | 'nokosly') => WEEKLY_PROFIT.reduce((total, week) => total + week[key], RUNNING_PROFIT[key])

  return {
    generatedAt: now.toISOString(),
    enabled: true,
    startDate: firstWeek,
    notes: sharingNotes('VAK-SMS'),
    sharedProviders: ['VAK-SMS'],
    completedWeeks: WEEKLY_PROFIT.length,
    capital: { depositUsd: pool.startUsd, usedUsd: CAPITAL_USED_USD, exhausted: false, profitPerUsd: cumulative / CAPITAL_USED_USD },
    profit: { total: cumulative, shared: cumulative, ping: sumOf('ping'), nokosly: sumOf('nokosly'), thisWeek: running },
    totals: {
      sharePercent: sum(partners.map((partner) => partner.sharePercent)),
      share: sum(partners.map((partner) => partner.share)),
      paid: sum(partners.map((partner) => partner.paid)),
      unpaid: sum(partners.map((partner) => partner.unpaid)),
      thisWeek: sum(partners.map((partner) => partner.thisWeek)),
    },
    pool,
    fxRate: config.fallbackFxRate,
    partners,
    weeks,
  }
}
