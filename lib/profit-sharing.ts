import type { ProfitSharing } from '@/lib/profit-sharing-types'

export const PROFIT_SHARING_ENV_KEYS = ['PING_ADMIN_URL', 'PING_PROFIT_SHARING_TOKEN'] as const

export function missingProfitSharingEnv(): string[] {
  return PROFIT_SHARING_ENV_KEYS.filter((key) => !process.env[key])
}

type Allocation = {
  id: string
  name: string
  shareBps: number
  shareIdr: string
  paidIdr: string
  unpaidIdr: string
  runningEstimateIdr: string
}

/** Shape of ping's GET /api/partner/profit-sharing (version 1). Amounts arrive as rupiah strings. */
type PingAnswer = {
  version: 1
  generated_at: string
  enabled: boolean
  start_date: string
  notes: string[]
  result: {
    completedWeeks: number
    weeks: { week: string; current: boolean; profitIdr: string; cumulativeIdr: string }[]
    totals: { profitIdr: string; sharedIdr: string; paidIdr: string; unpaidIdr: string; runningEstimateIdr: string }
    allocations: Allocation[]
  } | null
}

/** Setup problems (missing vars, wrong or absent token) that retrying cannot fix until someone changes the config. */
export class ProfitSharingSetupError extends Error {
  readonly setup = true
}

export async function getProfitSharing(): Promise<ProfitSharing> {
  const base = process.env.PING_ADMIN_URL
  const token = process.env.PING_PROFIT_SHARING_TOKEN
  if (!base || !token) throw new ProfitSharingSetupError(`Isi ${missingProfitSharingEnv().join(' + ')} di Vars`)

  const response = await fetch(new URL('/api/partner/profit-sharing', base), {
    headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  }).catch((error: Error) => {
    throw new Error(`Gagal menghubungi Ping: ${error.message}`)
  })
  if (response.status === 401) {
    throw new ProfitSharingSetupError('Token bagi hasil ditolak Ping. Samakan PING_PROFIT_SHARING_TOKEN dengan PROFIT_SHARING_SHARE_TOKEN di Ping.')
  }
  if (response.status === 404) {
    throw new ProfitSharingSetupError(
      'Ping belum membuka data bagi hasil: isi PROFIT_SHARING_SHARE_TOKEN di project Ping lalu redeploy Ping.',
    )
  }
  if (!response.ok) throw new Error(`Ping menjawab ${response.status}`)

  const body = (await response.json()) as PingAnswer
  const result = body.result
  return {
    generatedAt: body.generated_at,
    enabled: body.enabled,
    startDate: body.start_date,
    notes: body.notes,
    completedWeeks: result?.completedWeeks ?? 0,
    totals: {
      profit: Number(result?.totals.profitIdr ?? 0),
      shared: Number(result?.totals.sharedIdr ?? 0),
      paid: Number(result?.totals.paidIdr ?? 0),
      unpaid: Number(result?.totals.unpaidIdr ?? 0),
      thisWeek: Number(result?.totals.runningEstimateIdr ?? 0),
    },
    partners: (result?.allocations ?? []).map((partner) => ({
      id: partner.id,
      name: partner.name,
      sharePercent: partner.shareBps / 100,
      share: Number(partner.shareIdr),
      paid: Number(partner.paidIdr),
      unpaid: Number(partner.unpaidIdr),
      thisWeek: Number(partner.runningEstimateIdr),
    })),
    weeks: (result?.weeks ?? []).map((week) => ({
      week: week.week,
      current: week.current,
      profit: Number(week.profitIdr),
      cumulative: Number(week.cumulativeIdr),
    })),
  }
}
