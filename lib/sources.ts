import { nokoslyDb, pingDb } from '@/lib/db'
import { loadNokosly, loadNokoslyPayoff, loadPing, loadPingPayoff } from '@/lib/queries.mjs'

export type DayRow = { day: string; value: number; orders?: number }

export type PingRaw = {
  wallets: { total: number; users: number }
  providers: { provider: string; usd: number; observed_at: string | Date }[]
  dailyMargin: DayRow[]
  dailyBonus: DayRow[]
}

export type NokoslyRaw = {
  wallets: { total: number; users: number }
  providers: { id: string; name: string; usd: number; checked_at: string | Date | null }[]
  fxRate: number | null
  dailyMargin: DayRow[]
  dailyBonus: DayRow[]
}

export type RawData = { ping: PingRaw; nokosly: NokoslyRaw }

export const DATABASE_ENV_KEYS = ['PING_DATABASE_URL', 'NOKOSLY_DATABASE_URL'] as const

export function missingDatabaseEnv(): string[] {
  return DATABASE_ENV_KEYS.filter((key) => !process.env[key])
}

export async function loadRawData(): Promise<RawData> {
  const [ping, nokosly] = await Promise.all([
    loadPing(pingDb()).catch((error: Error) => {
      throw new Error(`Gagal baca DB Ping: ${error.message}`)
    }),
    loadNokosly(nokoslyDb()).catch((error: Error) => {
      throw new Error(`Gagal baca DB Nokosly: ${error.message}`)
    }),
  ])
  return { ping, nokosly } as RawData
}

export type PayoffRawSource = {
  margin: { margin: number; orders: number }
  bonus: { bonus: number }
  dailyMargin: DayRow[]
  dailyBonus: DayRow[]
}

export async function loadPayoffRaw(baseline: Date): Promise<Record<'ping' | 'nokosly', PayoffRawSource>> {
  const [ping, nokosly] = await Promise.all([
    loadPingPayoff(pingDb(), baseline).catch((error: Error) => {
      throw new Error(`Gagal baca DB Ping: ${error.message}`)
    }),
    loadNokoslyPayoff(nokoslyDb(), baseline).catch((error: Error) => {
      throw new Error(`Gagal baca DB Nokosly: ${error.message}`)
    }),
  ])
  return { ping, nokosly } as Record<'ping' | 'nokosly', PayoffRawSource>
}
