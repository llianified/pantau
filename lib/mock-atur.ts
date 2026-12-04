import { z } from 'zod'
import type { AturData, SettingGroup } from '@/lib/atur-types'

// Round-tripped so it reaches the client as plain JSON, the way the app's HTTP response does.
const schema = (shape: z.ZodType): unknown => JSON.parse(JSON.stringify(z.toJSONSchema(shape, { io: 'input' })))
const hoursAgo = (hours: number, now: number) => new Date(now - hours * 3_600_000).toISOString()

/** Adds the `x-options` annotation ping sends for pickable list fields. */
function withOptions(json: unknown, key: string, options: unknown[]) {
  const root = json as { properties: Record<string, Record<string, unknown>> }
  root.properties[key] = { ...root.properties[key], 'x-options': options }
  return root
}

function mockJapChoices() {
  const kinds = [
    ['Instagram', 'Followers'], ['Instagram', 'Likes'], ['Instagram', 'Views'],
    ['TikTok', 'Followers'], ['TikTok', 'Likes'], ['TikTok', 'Views'], ['X', 'Followers'], ['Telegram', 'Followers'],
  ] as const
  const flavours = ['HQ', 'Real Mixed', 'No Refill', '30 Days Refill', 'Lifetime Refill', 'Fast', 'Cheapest']
  return kinds.flatMap(([platform, kind], row) => flavours.map((flavour, column) => {
    const rate = 0.12 + row * 0.07 + column * 0.11
    return {
      value: row === 0 && column === 3 ? 6012 : 4000 + row * 100 + column * 7,
      label: `${platform} ${kind} - ${flavour}${column > 2 ? ' [Max 100K]' : ''}`,
      group: `${platform} · ${kind}`,
      note: `jual rp${Math.round(rate * 23_000).toLocaleString('id-ID')}/1000 · modal $${rate.toFixed(2).replace('.', ',')}/1000 · min 100`,
    }
  }))
}

const idr = z.number().int().min(0).max(100_000_000)
const percent = z.number().min(0).max(100)

/** Shapes modelled on the groups ping and nokosly report; values are made up. */
export function createMockAturData(now = Date.now()): AturData {
  const ping: SettingGroup[] = [
    {
      id: 'pricing',
      label: 'harga dan margin dasar',
      operation: 'edit',
      schema: schema(z.object({
        min_profit_idr: idr.meta({ title: 'Profit minimum (Rp)' }),
        markup_percent: percent.meta({ title: 'Markup (%)' }),
        fx_buffer: z.number().min(0).max(5_000).meta({ title: 'Buffer kurs (Rp)' }),
      })),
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
          qrisFeePercent: z.number().min(0).max(5),
          bonusTiers: z.array(z.object({ minIdr: idr, percent })).length(2),
        }),
      ),
      value: {
        minDepositIdr: 10_000,
        minCryptoDepositIdr: 50_000,
        qrisFeePercent: 0,
        bonusTiers: [
          { minIdr: 100_000, percent: 2 },
          { minIdr: 500_000, percent: 5 },
        ],
      },
      updatedAt: hoursAgo(120, now),
      updatedBy: 'pantau',
    },
    {
      id: 'api-limits',
      label: 'batas api',
      operation: 'edit',
      schema: schema(z.strictObject({ max_active_orders: z.number().int().min(1).max(500), requests_per_minute_per_key: z.number().int().min(1).max(3_000) })),
      value: { max_active_orders: 50, requests_per_minute_per_key: 300 },
      updatedAt: null,
      updatedBy: null,
    },
    {
      id: 'nokosly-banner',
      label: 'banner nokosly',
      operation: 'edit',
      schema: schema(z.strictObject({ enabled: z.boolean() })),
      value: { enabled: true },
      updatedAt: hoursAgo(2, now),
      updatedBy: 'admin lokal',
    },
    {
      id: 'profit-sharing',
      label: 'bagi hasil ping',
      operation: 'edit',
      schema: schema(z.strictObject({ enabled: z.boolean(), startDate: z.iso.date(), partners: z.array(z.strictObject({ name: z.string(), returnBps: z.number().int().min(0).max(10_000) })) })),
      value: { enabled: false, startDate: '2026-12-01', partners: [{ name: 'teman contoh', returnBps: 3_000 }] },
      updatedAt: null,
      updatedBy: null,
    },
    {
      id: 'sosmed-catalog',
      label: 'layanan sosmed (JAP)',
      operation: 'edit',
      schema: withOptions(
        schema(z.strictObject({ japServiceIds: z.array(z.number().int().positive()).max(200).meta({ title: 'ID layanan JAP' }) })),
        'japServiceIds',
        mockJapChoices(),
      ),
      value: { japServiceIds: [6012, 4321] },
      updatedAt: hoursAgo(10, now),
      updatedBy: 'pantau',
    },
    {
      id: 'provider-automation',
      label: 'otomasi provider · global',
      operation: 'edit',
      schema: schema(z.strictObject({ killSwitch: z.boolean(), version: z.number().int().min(0).meta({ readOnly: true }) })),
      value: { killSwitch: false, version: 1 },
      updatedAt: null,
      updatedBy: null,
    },
    {
      id: 'provider-automation:smsbower',
      label: 'otomasi provider · smsbower',
      operation: 'edit',
      schema: schema(z.strictObject({ autoPauseEnabled: z.boolean(), autoResumeEnabled: z.boolean(), pauseBasis: z.enum(['WHATSAPP', 'FIXED']), monitoringEnabled: z.boolean(), alertsEnabled: z.boolean(), criticalUsd: z.string().nullable(), resumeUsd: z.string().nullable(), version: z.number().int().min(0).meta({ readOnly: true }), monitorVersion: z.number().int().min(0).meta({ readOnly: true }) })),
      value: { autoPauseEnabled: false, autoResumeEnabled: false, pauseBasis: 'WHATSAPP', monitoringEnabled: true, alertsEnabled: false, criticalUsd: null, resumeUsd: null, version: 1, monitorVersion: 1 },
      updatedAt: null,
      updatedBy: null,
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
    {
      id: 'provider-automation',
      label: 'otomasi provider',
      operation: 'edit',
      schema: schema(z.strictObject({ autoPause: z.boolean(), autoFailover: z.boolean(), autoHold: z.boolean() })),
      value: { autoPause: true, autoFailover: true, autoHold: true },
      updatedAt: null,
      updatedBy: null,
    },
    {
      id: 'poor-tier',
      label: 'ambang tier jarang berhasil',
      operation: 'edit',
      schema: schema(z.strictObject({ poorTierRate: z.number().int().min(0).max(30), poorTierSamples: z.number().int().min(10).max(1_000) })),
      value: { poorTierRate: 8, poorTierSamples: 40 },
      updatedAt: null,
      updatedBy: null,
    },
    {
      id: 'alerts',
      label: 'peringatan kritis dan operasional',
      operation: 'edit',
      schema: schema(z.strictObject({ criticalAlerts: z.boolean(), opsAlerts: z.boolean() })),
      value: { criticalAlerts: true, opsAlerts: false },
      updatedAt: null,
      updatedBy: null,
    },
    {
      id: 'provider-low-balance',
      label: 'batas monitor saldo provider',
      operation: 'edit',
      schema: schema(z.strictObject({ grizzly: idr.max(10_000_000), smsbower: idr.max(10_000_000) })),
      value: { grizzly: 200_000, smsbower: 150_000 },
      updatedAt: null,
      updatedBy: null,
    },
  ]

  return {
    generatedAt: new Date(now).toISOString(),
    apps: [
      {
        app: 'ping',
        status: 'ok',
        groups: ping,
        history: [{
          id: '00000000-0000-4000-8000-000000000001', group: 'nokosly-banner', changedAt: hoursAgo(2, now),
          before: { enabled: false }, after: { enabled: true },
        }],
      },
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
