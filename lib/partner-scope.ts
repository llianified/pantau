import { buildStats } from '@/lib/build-stats'
import { config } from '@/lib/config'
import { providerKey } from '@/lib/stats'
import type { HubStats, Stats } from '@/lib/types'

const NO_WALLETS = { total: 0, users: 0 }

/** Midnight WIB on PARTNER_SINCE: the earliest order or topup a partner session can read. */
export function partnerSinceDate() {
  return new Date(`${config.partnerSince}T00:00:00+07:00`)
}

/**
 * The hub for a partner: every figure counts from PARTNER_SINCE, user balances are dropped,
 * and only the provider accounts holding the shared deposits stay listed.
 */
export function partnerStats(stats: Stats): HubStats {
  const shared = new Set(config.sharingProviders.map(providerKey))
  const scoped = buildStats({
    now: new Date(stats.generatedAt),
    daily: stats.daily,
    wallets: { ping: NO_WALLETS, nokosly: NO_WALLETS },
    providers: stats.providers.filter((p) => shared.has(providerKey(p.id))),
    fxRate: stats.fxRate,
    since: config.partnerSince,
  })

  return {
    ...scoped,
    liabilities: null,
    projects: {
      ping: { ...scoped.projects.ping, wallets: null },
      nokosly: { ...scoped.projects.nokosly, wallets: null },
    },
  }
}
