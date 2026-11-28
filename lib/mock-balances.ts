import {
  AGE_WEEKS,
  type AgeBin,
  type BalanceAnalytics,
  type BalanceCell,
  classifyActivity,
  classifySize,
  SMALL_BALANCE_BELOW,
  type SourceBalances,
} from '@/lib/balance-types'

type Profile = {
  users: number
  seed: number
  /** [maxIdleDays, share, medianBalance] — idle days are drawn uniformly inside each band. */
  bands: [number, number, number][]
  neverShare: number
}

// Shapes follow the real aggregate distribution: Ping is ~2 months old, Nokosly ~1 week.
const PROFILES: Record<'ping' | 'nokosly', Profile> = {
  ping: {
    users: 4_175,
    seed: 11,
    bands: [
      [7, 0.24, 4_400],
      [30, 0.47, 2_500],
      [60, 0.24, 1_450],
      [84, 0.05, 1_100],
    ],
    neverShare: 0.002,
  },
  nokosly: {
    users: 188,
    seed: 23,
    bands: [[6, 1, 6_000]],
    neverShare: 0.01,
  },
}

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildSource(profile: Profile): SourceBalances {
  const random = mulberry32(profile.seed)
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())

  const cells = new Map<string, BalanceCell>()
  const ages = new Map<number, AgeBin>()

  for (let i = 0; i < profile.users; i++) {
    let idleDays: number | null = null
    let median = 3_000
    if (random() >= profile.neverShare) {
      let pick = random()
      let lower = 0
      for (const [maxDays, share, bandMedian] of profile.bands) {
        median = bandMedian
        if (pick < share) {
          idleDays = Math.floor(lower + random() * (maxDays - lower + 1))
          break
        }
        pick -= share
        lower = maxDays + 1
      }
      idleDays ??= lower
    }

    const balance = Math.min(260_000, Math.max(100, Math.round((median * Math.exp(1.05 * normal())) / 25) * 25))
    const activity = classifyActivity(idleDays)
    const size = classifySize(balance)

    const cellKey = `${activity}:${size}`
    const cell = cells.get(cellKey) ?? { activity, size, users: 0, total: 0 }
    cell.users += 1
    cell.total += balance
    cells.set(cellKey, cell)

    if (idleDays !== null) {
      const week = Math.min(Math.floor(idleDays / 7), AGE_WEEKS)
      const bin = ages.get(week) ?? { week, users: 0, total: 0, small: 0 }
      bin.users += 1
      bin.total += balance
      if (balance < SMALL_BALANCE_BELOW) bin.small += balance
      ages.set(week, bin)
    }
  }

  return { cells: [...cells.values()], ages: [...ages.values()].sort((a, b) => a.week - b.week) }
}

const MOCK_SOURCES = { ping: buildSource(PROFILES.ping), nokosly: buildSource(PROFILES.nokosly) }

export function createMockBalanceAnalytics(): BalanceAnalytics {
  return { generatedAt: new Date().toISOString(), sources: MOCK_SOURCES, errors: {} }
}
