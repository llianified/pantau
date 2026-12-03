import { describe, expect, it } from 'vitest'
import { cashCheckRows, cashStatus, cleanNote, parseRupiahInput } from '@/lib/cash-check-calc'
import type { CashCheck } from '@/lib/cash-check-types'
import { isPartnerPath } from '@/lib/partner-access'

const check = (id: number, actual: number, expected: number): CashCheck => ({
  id,
  checkedAt: `2026-12-0${id}T02:00:00Z`,
  actual,
  expected,
  liabilities: 0,
  providersIdr: 0,
  note: null,
})

describe('parseRupiahInput', () => {
  it('reads amounts typed the Indonesian way', () => {
    expect(parseRupiahInput('11.250.000')).toBe(11_250_000)
    expect(parseRupiahInput('Rp 11.250.000')).toBe(11_250_000)
    expect(parseRupiahInput('rp11250000')).toBe(11_250_000)
    expect(parseRupiahInput(' 11 250 000 ')).toBe(11_250_000)
    expect(parseRupiahInput('11.250.000,50')).toBe(11_250_000)
    expect(parseRupiahInput('0')).toBe(0)
  })

  it('rejects anything that is not a whole rupiah amount', () => {
    for (const raw of ['', 'abc', '-5000', '11.250.000,505', '1e6', '12,3,4', '99999999999999']) {
      expect(parseRupiahInput(raw)).toBeNull()
    }
  })
})

describe('cashStatus', () => {
  it('matches within the tolerance and names the side otherwise', () => {
    expect(cashStatus(-10_000, 10_000)).toBe('cocok')
    expect(cashStatus(10_000, 10_000)).toBe('cocok')
    expect(cashStatus(-10_001, 10_000)).toBe('kurang')
    expect(cashStatus(25_000, 10_000)).toBe('lebih')
  })
})

describe('cashCheckRows', () => {
  it('measures each check against the one before it', () => {
    const rows = cashCheckRows([check(3, 900_000, 1_200_000), check(2, 1_000_000, 1_050_000), check(1, 500_000, 500_000)], 10_000)
    expect(rows.map((r) => r.difference)).toEqual([-300_000, -50_000, 0])
    expect(rows.map((r) => r.status)).toEqual(['kurang', 'kurang', 'cocok'])
    expect(rows.map((r) => r.shift)).toEqual([-250_000, -50_000, null])
  })
})

describe('cleanNote', () => {
  it('trims, collapses spaces and drops empty notes', () => {
    expect(cleanNote('  bayar   vps  ')).toBe('bayar vps')
    expect(cleanNote('   ')).toBeNull()
    expect(cleanNote('x'.repeat(250))).toHaveLength(200)
  })
})

describe('kas access', () => {
  it('stays owner-only', () => {
    expect(isPartnerPath('/kas')).toBe(false)
    expect(isPartnerPath('/api/kas')).toBe(false)
  })
})
