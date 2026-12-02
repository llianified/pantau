import { describe, expect, it } from 'vitest'
import { buildApiHealth, buildProviderHealth } from '@/lib/build-stats'
import { config } from '@/lib/config'

const balance = { id: 'vak', name: 'VAK-SMS', usd: 10, idr: 184_000, observedAt: '2026-12-02T08:00:00.000Z' }

describe('buildApiHealth', () => {
  it('flags a low success rate and a slow p95 once enough calls were made', () => {
    const health = buildApiHealth({ id: 'vak', calls: 400, ok: 360, p95Ms: config.slowApiMs + 1 })
    expect(health.okRate).toBe(0.9)
    expect(health.lowOk).toBe(true)
    expect(health.slow).toBe(true)
  })

  it('stays quiet on a healthy API', () => {
    const health = buildApiHealth({ id: 'vak', calls: 4_566, ok: 4_434, p95Ms: 772 })
    expect(health.lowOk).toBe(false)
    expect(health.slow).toBe(false)
  })

  it('does not flag a quiet hour with only a few calls', () => {
    const health = buildApiHealth({ id: 'vak', calls: config.minApiCalls - 1, ok: 0, p95Ms: 60_000 })
    expect(health.lowOk).toBe(false)
    expect(health.slow).toBe(false)
  })
})

describe('buildProviderHealth api', () => {
  it('attaches the API calls to the matching provider only', () => {
    const [health] = buildProviderHealth([balance], [], [{ id: 'vak', calls: 100, ok: 97, p95Ms: 500 }])
    expect(health.api?.calls).toBe(100)
    expect(health.api?.okRate).toBe(0.97)

    const [without] = buildProviderHealth([balance], [], [{ id: 'grizzly', calls: 100, ok: 97, p95Ms: 500 }])
    expect(without.api).toBeUndefined()
  })
})
