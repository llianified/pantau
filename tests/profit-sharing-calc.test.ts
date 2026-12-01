import { describe, expect, it } from 'vitest'
import { computeProfitSharing, nextTransferDay, transferDayLabel, type SharingInvestor, type SharingOrder, type SharingSource } from '@/lib/profit-sharing-calc'

/*
  Parity with Ping: the first cases are Ping's tests/admin/profit-sharing.test.ts, same inputs and the numbers Ping asserts,
  so Pantau's transfer figures cannot drift from Ping's arithmetic. The rest cover what only Pantau sees: Nokosly orders.
*/

const order = (
  at: string,
  costUsd: string | null,
  priceIdr: number,
  fxRate: string | null = '16000.000000',
  source: SharingSource = 'ping',
  refundedIdr = 0,
): SharingOrder => ({ at: Date.parse(at), source, costUsd, fxRate, priceIdr, refundedIdr })

/** A friend invests $5 once from Monday 30 Nov 2026 for a 25% commission and has been paid Rp 1.000. */
const friend = (patch: Partial<SharingInvestor> = {}): SharingInvestor => ({
  id: 'b', name: 'Teman', depositCents: 500, depositDate: '2026-11-30', bps: 2_500, paid: 1_000, ...patch,
})
const now = new Date('2026-11-30T12:00:00+07:00')
const run = (orders: SharingOrder[], investors: SharingInvestor[] = [friend()], at = now) =>
  computeProfitSharing({ enabled: true, startDate: '2026-11-30', investors, orders, fxRate: 16_000, notes: [], sharedProviders: ['VAK-SMS'], now: at })
const partnerOf = (result: ReturnType<typeof run>, id = 'b') => result.partners.find((partner) => partner.id === id)

describe('parity with Ping', () => {
  it('owes back every dollar spent plus the fixed commission and leaves the rest of the margin to the manager', () => {
    const result = run([order('2026-11-30T08:00:00+07:00', '1.0000', 20_000), order('2026-11-30T09:00:00+07:00', '1.0000', 20_000)])
    expect(result.capital).toEqual({ depositUsd: 5, usedUsd: 2, remainingUsd: 3, exhausted: false, exhaustedAt: null })
    expect(partnerOf(result)).toMatchObject({ usedUsd: 2, remainingUsd: 3, principal: 32_000, commission: 8_000, owed: 40_000, paid: 1_000, unpaid: 39_000 })
    expect(result.profit).toMatchObject({ total: 8_000, capital: 8_000, managerNet: 0 })
  })

  it('earns the full commission once the deposit is spent, whatever the orders earned', () => {
    const result = run([
      order('2026-11-30T09:00:00+07:00', '3.0000', 50_000),
      order('2026-11-30T10:00:00+07:00', '4.0000', 66_000),
      order('2026-11-30T11:00:00+07:00', '1.0000', 16_500),
    ])
    expect(result.capital).toEqual({ depositUsd: 5, usedUsd: 5, remainingUsd: 0, exhausted: true, exhaustedAt: '2026-11-30T03:00:00.000Z' })
    expect(result.totals).toMatchObject({ principal: 80_000, commission: 20_000 })
    expect(result.profit).toMatchObject({ total: 4_500, capital: 3_000, managerNet: -17_000 })
  })

  it('keeps 4-decimal costs and 6-decimal rates exact until the final rupiah', () => {
    const result = run([order('2026-11-30T08:00:00+07:00', '0.0430', 1_000, '16523.456789')])
    expect(partnerOf(result)).toMatchObject({ principal: 711, commission: 178, owed: 889 })
  })

  it('spends the earliest deposit first and a later one only from 00:00 WIB of its date', () => {
    const result = run(
      [order('2026-11-30T09:00:00+07:00', '1.5000', 30_000), order('2026-12-01T09:00:00+07:00', '1.0000', 20_000)],
      [friend({ id: 'a', name: 'A', depositCents: 100, paid: 0 }), friend({ id: 'c', name: 'C', depositCents: 200, depositDate: '2026-12-01', bps: 1_000, paid: 0 })],
      new Date('2026-12-02T12:00:00+07:00'),
    )
    expect(partnerOf(result, 'a')).toMatchObject({ usedUsd: 1, remainingUsd: 0, principal: 16_000, commission: 4_000 })
    expect(partnerOf(result, 'c')).toMatchObject({ usedUsd: 1, remainingUsd: 1, principal: 16_000, commission: 1_600 })
    expect(result.capital).toEqual({ depositUsd: 3, usedUsd: 2, remainingUsd: 1, exhausted: false, exhaustedAt: null })
  })

  it('spends a deposit saved on its date only from the moment it was saved', () => {
    const result = run(
      [order('2026-11-30T09:00:00+07:00', '1.0000', 20_000), order('2026-11-30T11:00:00+07:00', '1.0000', 20_000)],
      [friend({ depositAt: '2026-11-30T03:30:00.000Z' })],
    )
    expect(partnerOf(result)).toMatchObject({ usedUsd: 1, remainingUsd: 4, principal: 16_000 })
  })

  it('falls back to 00:00 WIB when the saved time is unreadable', () => {
    const result = run([order('2026-11-30T09:00:00+07:00', '1.0000', 20_000)], [friend({ depositAt: 'kemarin' })])
    expect(partnerOf(result)).toMatchObject({ usedUsd: 1, remainingUsd: 4 })
  })

  it('does not count a deposit dated after today', () => {
    const result = run([order('2026-11-30T08:00:00+07:00', '1.0000', 20_000)], [friend({ depositDate: '2026-12-05' })])
    expect(result.capital.depositUsd).toBe(0)
    expect(partnerOf(result)).toMatchObject({ depositUsd: 0, owed: 0 })
  })

  it('skips uncosted orders and orders before 00:00 WIB of the start date', () => {
    const result = run([
      order('2026-11-29T23:59:00+07:00', '1.0000', 20_000),
      order('2026-11-30T08:00:00+07:00', null, 20_000),
      order('2026-11-30T09:00:00+07:00', '1.0000', 17_000),
    ])
    expect(result.orders).toEqual({ counted: 1, uncosted: 1 })
    expect(result.capital.usedUsd).toBe(1)
    expect(result.profit?.capital).toBe(1_000)
  })

  it('lists every week from the start, the running one included', () => {
    const result = run(
      [order('2026-12-01T08:00:00+07:00', '1.0000', 20_000), order('2026-12-08T08:00:00+07:00', '1.0000', 18_000)],
      [friend()],
      new Date('2026-12-09T12:00:00+07:00'),
    )
    expect(result.weeks.map((week) => [week.week, week.current, week.principal, week.commission, week.profit?.total, week.profit?.capital])).toEqual([
      ['2026-11-30', false, 16_000, 4_000, 4_000, 4_000],
      ['2026-12-07', true, 16_000, 4_000, 2_000, 2_000],
    ])
    expect(result.completedWeeks).toBe(1)
    expect(result.totals.thisWeek).toBe(20_000)
    expect(result.profit?.thisWeek).toBe(2_000)
  })

  it('spends capital on an order refunded after completion, which earns minus its cost', () => {
    const result = run([order('2026-11-30T08:00:00+07:00', '1.0000', 20_000, '16000.000000', 'ping', 20_000)])
    expect(partnerOf(result)).toMatchObject({ usedUsd: 1, principal: 16_000, commission: 4_000, owed: 20_000 })
    expect(result.profit).toMatchObject({ total: -16_000, capital: -16_000, managerNet: -20_000 })
  })
})

describe('parity with Ping on the margin model', () => {
  /** The same $5 deposit, earning 30% of the margin of the orders it pays for instead of a fixed commission. */
  const marginFriend = (patch: Partial<SharingInvestor> = {}) => friend({ bps: 3_000, model: 'margin', ...patch })

  it("owes back every dollar spent plus its share of those orders' margin, and the rest to the manager", () => {
    const result = run([order('2026-11-30T08:00:00+07:00', '1.0000', 20_000), order('2026-11-30T09:00:00+07:00', '1.0000', 20_000)], [marginFriend()])
    expect(partnerOf(result)).toMatchObject({ returnModel: 'margin', returnPercent: 30, principal: 32_000, capitalProfit: 8_000, commission: 2_400, owed: 34_400 })
    expect(result.profit).toMatchObject({ capital: 8_000, managerNet: 5_600 })
    expect(result.weeks.at(-1)?.commission).toBe(2_400)
  })

  it("nets a loss against the deposit's other orders but never takes the share below Rp 0", () => {
    const orders = [
      order('2026-11-30T08:00:00+07:00', '1.0000', 20_000),
      order('2026-11-30T09:00:00+07:00', '1.0000', 20_000, '16000.000000', 'ping', 20_000),
    ]
    const afterLoss = run(orders, [marginFriend()])
    expect(partnerOf(afterLoss)).toMatchObject({ principal: 32_000, capitalProfit: -12_000, commission: 0, owed: 32_000, thisWeek: 32_000 })
    expect(afterLoss.profit?.managerNet).toBe(-12_000)

    const recovered = run([...orders, order('2026-11-30T10:00:00+07:00', '1.0000', 36_000, '16000.000000', 'nokosly')], [marginFriend()])
    expect(partnerOf(recovered)).toMatchObject({ capitalProfit: 8_000, commission: 2_400, owed: 50_400 })
    expect(recovered.weeks.at(-1)?.commission).toBe(2_400)
  })

  it('shares only the part of an order its deposit paid for', () => {
    const result = run([order('2026-11-30T08:00:00+07:00', '10.0000', 200_000)], [marginFriend()])
    expect(partnerOf(result)).toMatchObject({ usedUsd: 5, capitalProfit: 20_000, commission: 6_000 })
    expect(result.profit).toMatchObject({ total: 40_000, capital: 20_000, managerNet: 14_000 })
  })

  it('keeps a deposit without a model on the fixed commission, next to a margin one', () => {
    const result = run(
      [order('2026-11-30T08:00:00+07:00', '1.0000', 20_000), order('2026-11-30T09:00:00+07:00', '1.0000', 20_000)],
      [friend({ depositCents: 100 }), marginFriend({ id: 'm', depositCents: 100, paid: 0 })],
    )
    expect(partnerOf(result)).toMatchObject({ returnModel: 'fixed', commission: 4_000, capitalProfit: 4_000 })
    expect(partnerOf(result, 'm')).toMatchObject({ returnModel: 'margin', commission: 1_200, capitalProfit: 4_000 })
    expect(result.profit?.managerNet).toBe(2_800)
  })

  it('projects only the capital of a running margin deposit, since its share of later orders is unknown', () => {
    const result = run([order('2026-11-30T08:00:00+07:00', '1.0000', 20_000)], [marginFriend({ paid: 0 })])
    // $4 left at Rp 16.000, with no return on top; the Rp 1.200 already earned stays in owed.
    expect(partnerOf(result)).toMatchObject({ remainingUsd: 4, owed: 17_200, fullOwed: 17_200 + 64_000 })
    expect(result.totals.restOwed).toBe(64_000)
  })
})

describe('deposits in different provider accounts', () => {
  const on = (provider: string, hour: string, costUsd: string, priceIdr: number, source: SharingSource = 'ping') => ({
    ...order(`2026-11-30T${hour}:00:00+07:00`, costUsd, priceIdr, '16000.000000', source),
    provider,
  })
  const split = (sCents: number) => [
    friend({ id: 'v', name: 'V', depositCents: 100, paid: 0, provider: 'vak', providerLabel: 'VAK-SMS' }),
    friend({ id: 's', name: 'S', depositCents: sCents, paid: 0, provider: 'smsbower', providerLabel: 'SMSBower' }),
  ]

  it("spend each provider's orders only from the deposits in that provider's account", () => {
    // Ping's case: two dollars through the default account, V's one dollar pays half and the manager the rest; S is untouched.
    const result = run([on('vak', '08', '2.0000', 40_000), on('smsbower', '09', '1.0000', 40_000)], split(300))
    expect(partnerOf(result, 'v')).toMatchObject({ provider: 'VAK-SMS', usedUsd: 1, remainingUsd: 0, principal: 16_000, commission: 4_000 })
    expect(partnerOf(result, 's')).toMatchObject({ provider: 'SMSBower', usedUsd: 1, remainingUsd: 2, principal: 16_000, commission: 4_000 })
    expect(result.capital).toEqual({ depositUsd: 4, usedUsd: 2, remainingUsd: 2, exhausted: false, exhaustedAt: null })
    expect(result.profit).toMatchObject({ total: 32_000, capital: 28_000, managerNet: 20_000 })
  })

  it('let Nokosly orders spend the deposit in their own provider account', () => {
    const result = run([on('smsbower', '08', '1.0000', 20_000, 'nokosly')], split(300))
    expect(partnerOf(result, 'v')).toMatchObject({ usedUsd: 0 })
    expect(partnerOf(result, 's')).toMatchObject({ usedUsd: 1, principal: 16_000 })
  })

  it('are exhausted only when every provider account is spent', () => {
    expect(run([on('vak', '08', '1.0000', 20_000)], split(100)).capital.exhausted).toBe(false)
    expect(run([on('vak', '08', '1.0000', 20_000), on('smsbower', '09', '1.0000', 20_000)], split(100)).capital).toEqual({
      depositUsd: 2, usedUsd: 2, remainingUsd: 0, exhausted: true, exhaustedAt: '2026-11-30T02:00:00.000Z',
    })
  })
})

describe('Nokosly orders', () => {
  it('spend the same deposits in time order, at the rate each order was priced at', () => {
    const result = run([
      order('2026-11-30T08:00:00+07:00', '1.0000', 20_000),
      order('2026-11-30T09:00:00+07:00', '0.2000', 5_000, '18260.0000', 'nokosly'),
    ])
    // $0.20 at Rp 18.260 comes back as Rp 3.652 with Rp 913 commission, whatever today's rate is.
    expect(partnerOf(result)).toMatchObject({ usedUsd: 1.2, principal: 19_652, commission: 4_913 })
    expect(result.profit).toMatchObject({ ping: 4_000, nokosly: 1_348, total: 5_348 })
  })

  it('leave numbers alone when only today\'s rate moves', () => {
    const orders = [order('2026-11-30T09:00:00+07:00', '0.2000', 5_000, '18260.0000', 'nokosly')]
    const at = (fxRate: number) => computeProfitSharing({ enabled: true, startDate: '2026-11-30', investors: [friend()], orders, fxRate, notes: [], sharedProviders: [], now })
    expect(at(16_000).partners[0]).toMatchObject({ usedUsd: 0.2, principal: 3_652 })
    expect(at(17_500).partners[0]).toMatchObject({ usedUsd: 0.2, principal: 3_652 })
  })

  it('count a refunded order as minus its cost and an order without cost_raw as uncosted', () => {
    const result = run([
      order('2026-11-30T08:00:00+07:00', '0.2000', 5_000, '18260.0000', 'nokosly', 5_000),
      order('2026-11-30T09:00:00+07:00', null, 5_000, null, 'nokosly'),
    ])
    expect(result.orders).toEqual({ counted: 1, uncosted: 1 })
    expect(result.profit).toMatchObject({ nokosly: -3_652, managerNet: -3_652 - 913 })
  })
})

describe('transfers', () => {
  it('does not let one friend\'s overpayment hide another\'s shortfall', () => {
    const result = run(
      [order('2026-11-30T08:00:00+07:00', '2.0000', 40_000)],
      [friend({ id: 'a', depositCents: 100, paid: 50_000 }), friend({ id: 'c', depositCents: 400, depositDate: '2026-11-30', paid: 0 })],
    )
    // a is owed Rp 20.000 and got Rp 50.000; c is owed Rp 20.000 and got nothing.
    expect(result.totals.unpaid).toBe(20_000)
  })

  it('counts only unpaid running-week money and nets transfers out of the full-deposit projection', () => {
    const result = run(
      [order('2026-11-30T08:00:00+07:00', '2.0000', 40_000)],
      // a spends its whole $1 and is paid in full; c spends $1 of $4 and has received nothing.
      [friend({ id: 'a', depositCents: 100, paid: 20_000 }), friend({ id: 'c', depositCents: 400, paid: 0 })],
    )
    expect(result.totals.thisWeek).toBe(40_000)
    expect(result.totals.unpaid).toBe(20_000)
    expect(result.totals.unpaidThisWeek).toBe(20_000)
    // c's remaining $3 at Rp 16.000 + 25% = Rp 60.000 more; a has nothing left to receive.
    expect(result.totals.fullOwed).toBe(20_000 + 80_000)
    expect(result.totals.fullUnpaid).toBe(80_000)
  })
})

describe('held money', () => {
  it('adds the rupiah Ping values it at to what is owed, without touching capital or commission', () => {
    const orders = [order('2026-11-30T08:00:00+07:00', '1.0000', 20_000)]
    const withHeld = run(orders, [friend({ heldUsd: 0.5271, heldIdr: 9_777 })])
    const without = run(orders)
    // Same numbers Ping asserts: Rp 16.000 principal + Rp 4.000 commission + Rp 9.777 held.
    expect(partnerOf(withHeld)).toMatchObject({ heldUsd: 0.5271, held: 9_777, principal: 16_000, commission: 4_000, owed: 29_777, unpaid: 28_777 })
    expect(partnerOf(without)).toMatchObject({ heldUsd: 0, held: 0, owed: 20_000 })
    expect(partnerOf(withHeld)?.fullOwed).toBe((partnerOf(without)?.fullOwed ?? 0) + 9_777)
    expect(withHeld.capital).toEqual(without.capital)
    expect(withHeld.totals.commission).toBe(without.totals.commission)
    expect(withHeld.totals.held).toBe(9_777)
    expect(withHeld.totals.owed).toBe(without.totals.owed + 9_777)
    expect(withHeld.profit?.managerNet).toBe(without.profit?.managerNet)
  })
})

describe('one-time deposits', () => {
  it('pays 35% of each deposit once and projects only the deposit still running after a rollover', () => {
    // $5 in VAK is spent and paid by rolling it into a new $7 deposit in SMSBower, which has spent $1 so far.
    const result = run(
      [
        { ...order('2026-11-30T09:00:00+07:00', '5.0000', 100_000), provider: 'vak' },
        { ...order('2026-12-01T11:00:00+07:00', '1.0000', 20_000), provider: 'smsbower' },
      ],
      [
        friend({ id: 'first', depositCents: 500, bps: 3_500, paid: 108_000, provider: 'vak', providerLabel: 'VAK-SMS' }),
        friend({
          id: 'rolled', depositCents: 700, depositDate: '2026-12-01', depositAt: '2026-12-01T10:00:00+07:00', bps: 3_500, paid: 0,
          provider: 'smsbower', providerLabel: 'SMSBower',
        }),
      ],
      new Date('2026-12-01T12:00:00+07:00'),
    )
    // $5 × Rp 16.000 = Rp 80.000 back + 35% = Rp 28.000, once; nothing left to add.
    expect(partnerOf(result, 'first')).toMatchObject({ remainingUsd: 0, principal: 80_000, commission: 28_000, owed: 108_000, unpaid: 0, fullOwed: 108_000 })
    expect(partnerOf(result, 'rolled')).toMatchObject({ usedUsd: 1, remainingUsd: 6, principal: 16_000, commission: 5_600, owed: 21_600 })
    expect(result.capital).toMatchObject({ depositUsd: 12, remainingUsd: 6, exhausted: false })
    // The meter and projection cover the running $7 only: $6 left × Rp 16.000 × 1,35 = Rp 129.600, plus Rp 21.600 owed now.
    expect(result.totals.activeDepositUsd).toBe(7)
    expect(result.totals.restOwed).toBe(129_600)
    expect(result.totals.fullUnpaid).toBe(21_600 + 129_600)
    expect(result.totals.fullUnpaid - result.totals.restOwed).toBe(result.totals.unpaid)
  })
})

describe('parity with Ping for a deposit renewed daily', () => {
  /** $1 at a 50% commission, opening again each day once spent; no transfers yet. Ping's inputs and numbers. */
  const daily = (patch: Partial<SharingInvestor> = {}) => [friend({ id: 'd', depositCents: 100, bps: 5_000, paid: 0, renewDaily: true, ...patch })]
  const orders = [
    order('2026-11-30T08:00:00+07:00', '1.0000', 20_000),
    order('2026-11-30T09:00:00+07:00', '1.0000', 20_000),
    order('2026-12-01T08:00:00+07:00', '0.5000', 10_000, '16000.000000', 'nokosly'),
    order('2026-12-01T09:00:00+07:00', '0.5000', 10_000),
    order('2026-12-01T10:00:00+07:00', '1.0000', 20_000),
    order('2026-12-02T08:00:00+07:00', '0.2500', 5_000),
  ]
  const at = new Date('2026-12-02T20:00:00+07:00')

  it('opens the same amount again the next day, earns on every round and keeps the principal reinvested', () => {
    const result = run(orders, daily(), at)
    expect(partnerOf(result, 'd')).toMatchObject({
      renewDaily: true, renewing: true, renewUntil: null, rounds: 3, usedUsd: 2.25, remainingUsd: 0.75, principal: 0, commission: 18_000, owed: 18_000,
    })
    // Nothing is projected while it renews, and weeks list only its returns.
    expect(partnerOf(result, 'd')?.fullOwed).toBe(18_000)
    expect(result.capital.exhausted).toBe(false)
    expect(result.weeks.map((week) => [week.principal, week.commission])).toEqual([[0, 18_000]])
  })

  it("owes the last round's principal back once it stops renewing", () => {
    expect(partnerOf(run(orders, daily({ renewUntil: '2026-12-02' }), at), 'd'))
      .toMatchObject({ renewing: false, rounds: 3, principal: 4_000, commission: 18_000, owed: 22_000 })
    const stopped = run(orders, daily({ renewUntil: '2026-12-01' }), at)
    expect(partnerOf(stopped, 'd')).toMatchObject({ renewing: false, rounds: 2, usedUsd: 2, remainingUsd: 0, principal: 16_000, commission: 16_000, owed: 32_000 })
    expect(stopped.capital).toMatchObject({ exhausted: true, exhaustedAt: '2026-12-01T02:00:00.000Z' })
  })

  it('leaves a one-round deposit as it was', () => {
    expect(partnerOf(run(orders, daily({ renewDaily: false }), at), 'd'))
      .toMatchObject({ renewDaily: false, renewing: false, rounds: 1, usedUsd: 1, remainingUsd: 0, principal: 16_000, commission: 8_000 })
  })
})

describe('parity with Ping for an all-provider deposit', () => {
  const onProvider = (time: string, provider: string, costUsd: string, source: SharingSource = 'ping') =>
    ({ ...order(`2026-11-30T${time}:00+07:00`, costUsd, 40_000, '16000.000000', source), provider })

  it("lets every provider's orders spend it, the manager paying once it is spent", () => {
    const result = run([onProvider('08:00', 'grizzly', '0.6000', 'nokosly'), onProvider('09:00', 'vak', '0.6000')], [friend({ depositCents: 100, provider: 'all' })])
    expect(partnerOf(result)).toMatchObject({ usedUsd: 1, remainingUsd: 0, principal: 16_000, commission: 4_000 })
    expect(result.capital).toMatchObject({ depositUsd: 1, usedUsd: 1, exhausted: true })
  })

  it("is spent in start order together with the deposits in the order's own account", () => {
    const result = run([onProvider('09:00', 'vak', '1.5000')], [
      friend({ id: 'v', depositCents: 100, provider: 'vak' }),
      friend({ id: 'a', depositCents: 100, provider: 'all', depositAt: '2026-11-30T01:00:00.000Z' }),
    ])
    expect(partnerOf(result, 'v')).toMatchObject({ usedUsd: 1, remainingUsd: 0 })
    expect(partnerOf(result, 'a')).toMatchObject({ usedUsd: 0.5, remainingUsd: 0.5 })
  })
})

describe('money with the manager and what was rolled over', () => {
  const at = new Date('2026-12-02T20:00:00+07:00')
  const orders = [order('2026-11-30T08:00:00+07:00', '1.0000', 20_000), order('2026-12-02T08:00:00+07:00', '0.2500', 5_000)]

  it("counts a renewing deposit's whole capital, and only the unspent part of the others, at today's rate", () => {
    const result = run(orders, [
      friend({ id: 'd', depositCents: 100, bps: 5_000, paid: 0, renewDaily: true }),
      friend({ id: 'o', depositCents: 200, paid: 0, provider: 'smsbower' }),
    ], at)
    // The daily $1 is in round 2 with $0.75 left, but all of it stays invested: Rp 16.000; the other $2 is untouched.
    expect(partnerOf(result, 'd')).toMatchObject({ renewing: true, remainingUsd: 0.75, capitalIn: 16_000 })
    expect(partnerOf(result, 'o')).toMatchObject({ remainingUsd: 2, capitalIn: 32_000 })
    expect(result.totals).toMatchObject({ capitalRenewing: 16_000, capitalUnspent: 32_000, commission: 10_000, commissionThisWeek: 10_000 })
  })

  it('keeps rolled-over transfers apart from money sent, and adds up what friends sent in', () => {
    const result = run(orders, [friend({ paid: 20_000, rolled: 15_000, funded: 104_000 }), friend({ id: 'c', depositCents: 100, paid: 0 })], at)
    expect(partnerOf(result)).toMatchObject({ paid: 20_000, rolled: 15_000, funded: 104_000 })
    expect(partnerOf(result, 'c')).toMatchObject({ rolled: 0, funded: null })
    expect(result.totals).toMatchObject({ paid: 20_000, rolled: 15_000, funded: 104_000 })
  })
})

describe('weekly transfer day', () => {
  it('is Monday in WIB: the day itself on a Monday, else the next one', () => {
    expect(nextTransferDay('2026-12-07T01:00:00.000Z')).toBe('2026-12-07')
    expect(nextTransferDay('2026-12-01T21:57:00.000Z')).toBe('2026-12-07')
    // Sunday 23:30 WIB is still Sunday; half an hour later it is Monday the 14th.
    expect(nextTransferDay('2026-12-13T16:30:00.000Z')).toBe('2026-12-14')
    expect(nextTransferDay('2026-12-13T17:00:00.000Z')).toBe('2026-12-14')
  })

  it('reads as "hari ini" on the day and as the weekday and date before it', () => {
    expect(transferDayLabel('2026-12-07T01:00:00.000Z')).toBe('hari ini')
    expect(transferDayLabel('2026-12-01T21:57:00.000Z')).toBe('Senin, 7 Des')
  })
})
