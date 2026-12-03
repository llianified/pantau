import { describe, expect, it } from 'vitest'
import { buildPayoff, type PayoffAnchor } from '@/lib/build-payoff'
import { config } from '@/lib/config'

const BASELINE_AT = new Date('2026-11-28T02:14:00Z')
const LIABILITIES = 20_000_000
const PROVIDERS = 500_000

const input = (anchor: PayoffAnchor | null = null) => ({
  now: new Date('2026-12-03T05:00:00Z'),
  today: '2026-12-03',
  baselineAt: BASELINE_AT,
  since: {
    pingMargin: 1_000_000,
    pingOrders: 100,
    nokoslyMargin: 500_000,
    nokoslyOrders: 50,
    pingBonus: 0,
    nokoslyBonus: 0,
    pingTopup: 0,
    nokoslyTopup: 0,
    topupFeeEstimated: false,
  },
  yesterdayNet: 300_000,
  todayNet: 100_000,
  avgNetPerDay: 300_000,
  liabilities: LIABILITIES,
  providersIdr: PROVIDERS,
  anchor,
})

const share = config.salaryShare
const rulePayoff = 1_500_000 * (1 - share)

describe('buildPayoff', () => {
  it('counts the deficit from the salary rule alone before any cash check', () => {
    const payoff = buildPayoff(input())
    expect(payoff.remaining).toBeCloseTo(config.baselineDeficit - rulePayoff)
    expect(payoff.paid).toBeCloseTo(rulePayoff)
    expect(payoff.reconciled).toBeNull()
  })

  it('counts the deficit from the latest cash check, then only the flows after it', () => {
    const actual = 11_000_000
    const net = 200_000
    const payoff = buildPayoff(input({ at: new Date('2026-12-02T02:00:00Z'), actual, liabilities: LIABILITIES, providersIdr: PROVIDERS, net }))
    const remaining = LIABILITIES - PROVIDERS - actual - net * (1 - share)
    expect(payoff.remaining).toBeCloseTo(remaining)
    expect(payoff.paid).toBeCloseTo(config.baselineDeficit - remaining)
    expect(payoff.reconciled?.actual).toBe(actual)
    expect(payoff.reconciled?.correction).toBeCloseTo(remaining - (config.baselineDeficit - rulePayoff))
    expect(payoff.cash.expected).toBeCloseTo(actual + net * (1 - share))
  })

  it('expects the bank to hold what the check found when nothing came in since', () => {
    const payoff = buildPayoff(input({ at: new Date('2026-12-03T04:59:00Z'), actual: 9_876_543, liabilities: LIABILITIES, providersIdr: PROVIDERS, net: 0 }))
    expect(payoff.cash.expected).toBeCloseTo(9_876_543)
  })

  it('takes no salary out of a loss since the check', () => {
    const payoff = buildPayoff(input({ at: new Date('2026-12-02T02:00:00Z'), actual: 11_000_000, liabilities: LIABILITIES, providersIdr: PROVIDERS, net: -50_000 }))
    expect(payoff.remaining).toBeCloseTo(LIABILITIES - PROVIDERS - 11_000_000 + 50_000)
  })

  it('ignores a check from before the baseline', () => {
    const payoff = buildPayoff(input({ at: new Date('2026-11-20T00:00:00Z'), actual: 0, liabilities: LIABILITIES, providersIdr: PROVIDERS, net: 0 }))
    expect(payoff.reconciled).toBeNull()
    expect(payoff.remaining).toBeCloseTo(config.baselineDeficit - rulePayoff)
  })
})
