import { buildStats, chartDays, jakartaClock, type ProviderUsage } from '@/lib/build-stats'
import { config } from '@/lib/config'
import type { DailyPoint, ProviderBalance, Stats } from '@/lib/types'

const MOCK_PROVIDERS = [
  { id: '5sim', name: '5SIM', usd: 14.2 },
  { id: 'sms-hub', name: 'SMS-Hub', usd: 9.85 },
  { id: 'hero-sms', name: 'Hero-SMS', usd: 5.7 },
]

// USD spent over 7 days and today's ended orders at a full day; SMS-Hub runs low and Grizzly (no balance reading) fails a lot.
const MOCK_USAGE = [
  { id: '5sim', name: '5SIM', spentUsd: 42, done: 64, failed: 9 },
  { id: 'sms-hub', name: 'SMS-Hub', spentUsd: 49.5, done: 58, failed: 14 },
  { id: 'hero-sms', name: 'Hero-SMS', spentUsd: 6.3, done: 11, failed: 2 },
  { id: 'grizzly', name: 'Grizzly', spentUsd: 3.1, done: 12, failed: 15 },
]

const MOCK_WALLETS = {
  ping: { total: 19_126_665, users: 4_175 },
  nokosly: { total: 1_155_300, users: 188 },
}

// Stable pseudo-random value in [0, 1) per day, so the chart doesn't jump on every refresh.
function seeded(day: string, salt: number) {
  let hash = 2166136261 ^ salt
  for (const char of day) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return ((hash >>> 0) % 10_000) / 10_000
}

function mockDay(day: string, scale = 1): DailyPoint {
  const ping = Math.round((45_000 + seeded(day, 1) * 55_000) * scale)
  const nokosly = Math.round((12_000 + seeded(day, 2) * 30_000) * scale)
  const bonus = seeded(day, 3) > 0.55 ? 1_500 + seeded(day, 4) * 7_500 : 0
  return {
    day,
    ping,
    nokosly,
    pingOrders: Math.round(ping / 1_150),
    nokoslyOrders: Math.round(nokosly / 900),
    pingBonus: Math.round(bonus * 0.65 * scale),
    nokoslyBonus: Math.round(bonus * 0.35 * scale),
  }
}

export function createMockStats(now = new Date()): Stats {
  const { today, dayProgress } = jakartaClock(now)
  const daily = chartDays(today).map((day) => mockDay(day, day === today ? dayProgress : 1))

  const fxRate = config.fallbackFxRate
  const providers: ProviderBalance[] = MOCK_PROVIDERS.map((p, index) => ({
    ...p,
    idr: p.usd * fxRate,
    observedAt: new Date(now.getTime() - (index + 1) * 4 * 60 * 1000).toISOString(),
  }))

  const usage: ProviderUsage[] = MOCK_USAGE.map((u) => ({
    ...u,
    done: Math.round(u.done * dayProgress),
    failed: Math.round(u.failed * dayProgress),
  }))

  return {
    ...buildStats({ now, daily, wallets: MOCK_WALLETS, providers, usage, fxRate }),
    alerts: { orderIssues: 2, topupIssues: 0 },
  }
}
