import { config } from '@/lib/config'
import { nokoslyDb, pingDb } from '@/lib/db'
import {
  loadNokosly,
  loadNokoslyPayoff,
  loadNokoslyPayoffTotals,
  loadPing,
  loadPingPayoff,
  loadPingPayoffTotals,
} from '@/lib/queries.mjs'

/** `estimated` counts the top-ups of the day whose gateway fee was estimated at `config.cashiFeeRate`. */
export type DayRow = { day: string; value: number; orders?: number; estimated?: number }

/** One provider's orders: USD spent on completed orders over the last 7 days, and today's orders that have ended. */
export type ProviderUsageRow = { provider: string; spent_usd: number; done: number; failed: number }

/** Ping's calls to one provider's API over the last hour. */
export type ProviderApiRow = { provider: string; calls: number; ok: number; p95_ms: number }

export type PingRaw = {
  wallets: { total: number; users: number }
  providers: { provider: string; usd: number; observed_at: string | Date }[]
  dailyMargin: DayRow[]
  dailyBonus: DayRow[]
  dailyTopup: DayRow[]
  usage: ProviderUsageRow[]
  api: ProviderApiRow[]
}

export type NokoslyRaw = {
  wallets: { total: number; users: number }
  providers: { id: string; name: string; usd: number; checked_at: string | Date | null }[]
  fxRate: number | null
  dailyMargin: DayRow[]
  dailyBonus: DayRow[]
  dailyTopup: DayRow[]
  usage: ProviderUsageRow[]
}

export type RawData = { ping: PingRaw; nokosly: NokoslyRaw }

export const DATABASE_ENV_KEYS = ['PING_DATABASE_URL', 'NOKOSLY_DATABASE_URL'] as const

export function missingDatabaseEnv(): string[] {
  return DATABASE_ENV_KEYS.filter((key) => !process.env[key])
}

/** `todayStart` is 00:00 WIB today, where the per-provider success counts start. */
export async function loadRawData(todayStart: Date): Promise<RawData> {
  const [ping, nokosly] = await Promise.all([
    loadPing(pingDb(), todayStart, config.cashiFeeRate).catch((error: Error) => {
      throw new Error(`Gagal baca DB Ping: ${error.message}`)
    }),
    loadNokosly(nokoslyDb(), todayStart, config.cashiFeeRate).catch((error: Error) => {
      throw new Error(`Gagal baca DB Nokosly: ${error.message}`)
    }),
  ])
  return { ping, nokosly } as RawData
}

export type PayoffRawSource = {
  margin: { margin: number; orders: number }
  bonus: { bonus: number }
  topup: { topup: number; estimated: number }
  dailyMargin: DayRow[]
  dailyBonus: DayRow[]
  dailyTopup: DayRow[]
}

export async function loadPayoffRaw(baseline: Date): Promise<Record<'ping' | 'nokosly', PayoffRawSource>> {
  const [ping, nokosly] = await Promise.all([
    loadPingPayoff(pingDb(), baseline, config.cashiFeeRate).catch((error: Error) => {
      throw new Error(`Gagal baca DB Ping: ${error.message}`)
    }),
    loadNokoslyPayoff(nokoslyDb(), baseline, config.cashiFeeRate).catch((error: Error) => {
      throw new Error(`Gagal baca DB Nokosly: ${error.message}`)
    }),
  ])
  return { ping, nokosly } as Record<'ping' | 'nokosly', PayoffRawSource>
}

export type PayoffTotals = Pick<PayoffRawSource, 'margin' | 'bonus' | 'topup'>

/** Only the three totals since `since`, half the queries of `loadPayoffRaw`. */
export async function loadPayoffTotals(since: Date): Promise<Record<'ping' | 'nokosly', PayoffTotals>> {
  const [ping, nokosly] = await Promise.all([
    loadPingPayoffTotals(pingDb(), since, config.cashiFeeRate).catch((error: Error) => {
      throw new Error(`Gagal baca DB Ping: ${error.message}`)
    }),
    loadNokoslyPayoffTotals(nokoslyDb(), since, config.cashiFeeRate).catch((error: Error) => {
      throw new Error(`Gagal baca DB Nokosly: ${error.message}`)
    }),
  ])
  return { ping, nokosly } as Record<'ping' | 'nokosly', PayoffTotals>
}
