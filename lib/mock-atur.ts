import { z } from 'zod'
import type { AturData, SettingGroup } from '@/lib/atur-types'

// Round-tripped so it reaches the client as plain JSON, the way the app's HTTP response does.
const schema = (shape: z.ZodType): unknown => JSON.parse(JSON.stringify(z.toJSONSchema(shape, { io: 'input' })))
const hoursAgo = (hours: number, now: number) => new Date(now - hours * 3_600_000).toISOString()

const idr = z.number().int().min(0).max(100_000_000)
const percent = z.number().min(0).max(100)

/** Shapes modelled on the groups ping and nokosly report; values are made up. */
export function createMockAturData(now = Date.now()): AturData {
  const ping: SettingGroup[] = [
    {
      id: 'pricing',
      label: 'harga dan margin dasar',
      operation: 'edit',
      schema: schema(z.object({ min_profit_idr: idr, markup_percent: percent, fx_buffer: z.number().min(0).max(5_000) })),
      value: { min_profit_idr: 500, markup_percent: 12, fx_buffer: 150 },
      updatedAt: hoursAgo(26, now),
      updatedBy: 'pantau',
    },
    {
      id: 'operational',
      label: 'batas order',
      operation: 'edit',
      schema: schema(
        z.object({
          max_active_orders_per_user: z.number().int().min(1).max(50),
          max_orders_per_minute: z.number().int().min(1).max(120),
          max_order_attempts_per_minute: z.number().int().min(1).max(240),
        }),
      ),
      value: { max_active_orders_per_user: 5, max_orders_per_minute: 10, max_order_attempts_per_minute: 20 },
      updatedAt: hoursAgo(3, now),
      updatedBy: 'admin lokal',
    },
    {
      id: 'deposit',
      label: 'batas dan bonus top up',
      operation: 'edit',
      schema: schema(
        z.object({
          minDepositIdr: idr,
          minCryptoDepositIdr: idr,
          bonusTiers: z.array(z.object({ minIdr: idr, percent })).length(2),
        }),
      ),
      value: {
        minDepositIdr: 10_000,
        minCryptoDepositIdr: 50_000,
        bonusTiers: [
          { minIdr: 100_000, percent: 2 },
          { minIdr: 500_000, percent: 5 },
        ],
      },
      updatedAt: hoursAgo(120, now),
      updatedBy: 'pantau',
    },
    {
      id: 'fx-refresh',
      label: 'perbarui kurs pasar',
      operation: 'refresh',
      schema: schema(z.object({})),
      value: { fxRate: 16_420 },
      updatedAt: hoursAgo(1, now),
      updatedBy: 'otomatis',
    },
    {
      id: 'provider-ordering:smsbower',
      label: 'order provider · smsbower',
      operation: 'edit',
      schema: schema(z.object({ enabled: z.boolean() })),
      value: { enabled: true },
      updatedAt: hoursAgo(48, now),
      updatedBy: 'pantau',
    },
    {
      id: 'provider-ordering:hero',
      label: 'order provider · hero',
      operation: 'edit',
      schema: schema(z.object({ enabled: z.boolean() })),
      value: { enabled: false },
      updatedAt: hoursAgo(6, now),
      updatedBy: 'otomatis',
    },
  ]

  const nokosly: SettingGroup[] = [
    {
      id: 'markup',
      label: 'markup dan margin',
      operation: 'edit',
      schema: schema(z.object({ markup: percent, minProfit: idr, maxCost: idr })),
      value: { markup: 15, minProfit: 400, maxCost: 25_000 },
      updatedAt: hoursAgo(30, now),
      updatedBy: 'pantau',
    },
    {
      id: 'orders',
      label: 'order',
      operation: 'edit',
      schema: schema(z.object({ stopOrders: z.boolean(), cancelAfter: z.number().int().min(60).max(3_600) })),
      value: { stopOrders: false, cancelAfter: 1_200 },
      updatedAt: null,
      updatedBy: null,
    },
    {
      id: 'bonus',
      label: 'bonus dan referral',
      operation: 'edit',
      schema: schema(z.object({ referralOn: z.boolean(), friendBonus: idr, referrerBonus: idr })),
      value: { referralOn: true, friendBonus: 2_000, referrerBonus: 1_000 },
      updatedAt: hoursAgo(72, now),
      updatedBy: 'admin lokal',
    },
  ]

  return {
    generatedAt: new Date(now).toISOString(),
    apps: [
      { app: 'ping', status: 'ok', groups: ping },
      { app: 'nokosly', status: 'ok', groups: nokosly },
    ],
    changes: [
      {
        id: 3,
        changedAt: hoursAgo(26, now),
        app: 'ping',
        group: 'pricing',
        before: { min_profit_idr: 400, markup_percent: 12, fx_buffer: 150 },
        after: { min_profit_idr: 500, markup_percent: 12, fx_buffer: 150 },
        reason: 'margin tipis di layanan murah',
        result: 'ok',
        error: null,
      },
      {
        id: 2,
        changedAt: hoursAgo(30, now),
        app: 'nokosly',
        group: 'markup',
        before: { markup: 12, minProfit: 400, maxCost: 25_000 },
        after: { markup: 15, minProfit: 400, maxCost: 25_000 },
        reason: null,
        result: 'ok',
        error: null,
      },
      {
        id: 1,
        changedAt: hoursAgo(31, now),
        app: 'nokosly',
        group: 'markup',
        before: { markup: 12, minProfit: 400, maxCost: 25_000 },
        after: { markup: 15, minProfit: 400, maxCost: 25_000 },
        reason: null,
        result: 'gagal',
        error: 'Gagal ubah setting Nokosly: tidak menjawab dalam 10 detik',
      },
    ],
  }
}
