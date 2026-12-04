import { createHmac, timingSafeEqual } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  appSettingsResponseSchema,
  choiceFields,
  diffSettings,
  flattenLeaves,
  isNullableTextField,
  keyLabel,
  leafLabel,
  parseLeafInput,
  readAppBody,
  readOnlyFields,
  saveSettingSchema,
  schemaError,
  setAtPath,
  settingsEndpoint,
  validateSave,
} from '@/lib/atur-calc'
import { pantauHeaders } from '@/lib/atur-sign'
import type { SettingGroup } from '@/lib/atur-types'
import { isPartnerPath } from '@/lib/partner-access'

const group = (overrides: Partial<SettingGroup> = {}): SettingGroup => ({
  id: 'pricing',
  label: 'harga dan margin dasar',
  operation: 'edit',
  schema: z.toJSONSchema(z.object({ min_profit_idr: z.number().int().min(0), markup_percent: z.number().max(100) }), {
    io: 'input',
  }),
  value: { min_profit_idr: 500, markup_percent: 12 },
  updatedAt: null,
  updatedBy: null,
  ...overrides,
})

describe('pantauHeaders', () => {
  it('signs the way the ping endpoint verifies it', () => {
    const token = 'x'.repeat(43)
    const body = JSON.stringify({ group: 'pricing' })
    const headers = pantauHeaders(token, body, 1_796_000_000_123)
    expect(headers.authorization).toBe(`Bearer ${token}`)
    expect(headers['x-pantau-timestamp']).toBe('1796000000')
    // Mirrors verifyPantauRequest in ping's lib/admin/pantau-request.ts.
    const expected = createHmac('sha256', token).update(`${headers['x-pantau-timestamp']}.`).update(Buffer.from(body)).digest()
    expect(timingSafeEqual(expected, Buffer.from(headers['x-pantau-signature'], 'hex'))).toBe(true)
  })

  it('signs an empty body for reads', () => {
    const headers = pantauHeaders('token', '', 1_796_000_000_000)
    expect(headers['x-pantau-signature']).toBe(createHmac('sha256', 'token').update('1796000000.').digest('hex'))
  })
})

describe('leaf editing', () => {
  const value = { minDepositIdr: 10_000, bonusTiers: [{ minIdr: 100_000, percent: 2 }], on: true }

  it('flattens nested settings into dotted paths', () => {
    expect(flattenLeaves(value).map((leaf) => leaf.key)).toEqual([
      'minDepositIdr',
      'bonusTiers.0.minIdr',
      'bonusTiers.0.percent',
      'on',
    ])
  })

  it('sets a nested value without touching the original', () => {
    const next = setAtPath(value, ['bonusTiers', 0, 'percent'], 3)
    expect(next).toEqual({ ...value, bonusTiers: [{ minIdr: 100_000, percent: 3 }] })
    expect(value.bonusTiers[0].percent).toBe(2)
  })

  it('lists only the fields that changed', () => {
    expect(diffSettings(value, setAtPath(value, ['on'], false))).toEqual([{ key: 'on', before: true, after: false }])
    expect(diffSettings(value, structuredClone(value))).toEqual([])
    expect(diffSettings({ a: 1 }, { a: 1, b: 2 })).toEqual([{ key: 'b', before: undefined, after: 2 }])
  })

  it('reads typed numbers and keeps strings as typed', () => {
    expect(parseLeafInput('2,5', 2)).toEqual({ ok: true, value: 2.5 })
    expect(parseLeafInput(' 16250 ', 16_000)).toEqual({ ok: true, value: 16_250 })
    expect(parseLeafInput('−5', 1)).toEqual({ ok: true, value: -5 })
    expect(parseLeafInput('abc', 1)).toEqual({ ok: false })
    expect(parseLeafInput('1.2.3', 1)).toEqual({ ok: false })
    expect(parseLeafInput(' halo ', 'x')).toEqual({ ok: true, value: ' halo ' })
    expect(parseLeafInput('', null)).toEqual({ ok: true, value: null })
  })

  it('preserves nullable text thresholds as decimal strings and clears them to null', () => {
    const schema = z.toJSONSchema(z.object({ criticalUsd: z.string().nullable(), markup: z.number().nullable() }))
    expect(isNullableTextField(schema, ['criticalUsd'])).toBe(true)
    expect(isNullableTextField(schema, ['markup'])).toBe(false)
    expect(parseLeafInput('0,15', null, true)).toEqual({ ok: true, value: '0,15' })
    expect(parseLeafInput('', '0.15', true)).toEqual({ ok: true, value: null })
  })
})

describe('save validation', () => {
  const input = { app: 'ping', group: 'pricing', value: { min_profit_idr: 600, markup_percent: 12 }, expected: { min_profit_idr: 500, markup_percent: 12 }, reason: '' }

  it('accepts a well-formed save and trims the reason', () => {
    const parsed = saveSettingSchema.safeParse({ ...input, reason: '  naik  ' })
    expect(parsed.success && parsed.data.reason).toBe('naik')
  })

  it('rejects unknown apps, odd group ids, extra fields and oversized values', () => {
    expect(saveSettingSchema.safeParse({ ...input, app: 'other' }).success).toBe(false)
    expect(saveSettingSchema.safeParse({ ...input, group: '../admin' }).success).toBe(false)
    expect(saveSettingSchema.safeParse({ ...input, requestId: 'x' }).success).toBe(false)
    expect(saveSettingSchema.safeParse({ ...input, reason: 'x'.repeat(241) }).success).toBe(false)
    expect(saveSettingSchema.safeParse({ ...input, value: { blob: 'x'.repeat(40_000) } }).success).toBe(false)
  })

  it('checks the value against the schema the app reports', () => {
    expect(validateSave(input, group())).toBeNull()
    expect(validateSave(input, undefined)).toBe('Grup setting tidak dikenal di app.')
    expect(validateSave({ ...input, value: input.expected }, group())).toBe('Tidak ada yang berubah.')
    expect(validateSave({ ...input, value: { min_profit_idr: -1, markup_percent: 12 } }, group())).toMatch(/^min_profit_idr:/)
    expect(validateSave({ ...input, value: { min_profit_idr: 600, markup_percent: 'x' } }, group())).toMatch(/^markup_percent:/)
  })

  it('keeps the app revision in the value but blocks editing it', () => {
    const schema = z.toJSONSchema(z.object({ killSwitch: z.boolean(), version: z.number().int().meta({ readOnly: true }) }))
    const current = { killSwitch: false, version: 1 }
    const setting = group({ schema, value: current })
    expect(readOnlyFields(schema)).toEqual(['version'])
    expect(validateSave({ expected: current, value: { ...current, killSwitch: true } }, setting)).toBeNull()
    expect(validateSave({ expected: current, value: { ...current, version: 2 } }, setting)).toBe('version: tidak dapat diubah.')
  })

  it('lets refresh actions through with no value', () => {
    expect(validateSave({ value: {}, expected: {} }, group({ operation: 'refresh' }))).toBeNull()
  })

  it('refuses to validate against a schema it cannot read', () => {
    expect(schemaError(null, {})).toBe('Skema dari app tidak bisa dibaca.')
  })
})

describe('app responses', () => {
  it('unwraps the ping envelope', () => {
    expect(readAppBody(true, 200, { ok: true, data: { groups: [] } })).toEqual({ ok: true, data: { groups: [] } })
    expect(readAppBody(false, 409, { ok: false, error: { code: 'CONFLICT', message: 'Pengaturan sudah berubah.' } })).toEqual({
      ok: false,
      message: 'Pengaturan sudah berubah.',
    })
    expect(readAppBody(false, 502, null)).toEqual({ ok: false, message: 'HTTP 502' })
  })

  it('accepts services without history and strips unrelated history fields', () => {
    const entry = { id: '00000000-0000-4000-8000-000000000001', group: 'nokosly-banner', changedAt: '2026-12-01T00:00:00.000Z', before: { enabled: false }, after: { enabled: true } }
    expect(appSettingsResponseSchema.parse({ groups: [] })).toEqual({ groups: [] })
    expect(appSettingsResponseSchema.parse({ groups: [], history: [{ ...entry, adminEmail: 'admin@example.test' }] }).history).toEqual([entry])
    expect(appSettingsResponseSchema.parse({ groups: [], history: ['invalid entry'] })).toEqual({ groups: [], history: [] })
  })

  it('only talks to https endpoints without query or credentials', () => {
    expect(settingsEndpoint('https://pingotp.com/api/internal/pantau/settings')?.pathname).toBe('/api/internal/pantau/settings')
    expect(settingsEndpoint('http://localhost:3000/api/internal/pantau/settings')).not.toBeNull()
    expect(settingsEndpoint('http://pingotp.com/api/internal/pantau/settings')).toBeNull()
    expect(settingsEndpoint('https://pingotp.com/api/internal/pantau/settings?x=1')).toBeNull()
    expect(settingsEndpoint('https://user:pass@pingotp.com/api')).toBeNull()
    expect(settingsEndpoint('bukan url')).toBeNull()
  })
})

describe('atur access', () => {
  it('stays out of the partner allowlist', () => {
    expect(isPartnerPath('/atur')).toBe(false)
    expect(isPartnerPath('/api/atur')).toBe(false)
  })
})

describe('field labels', () => {
  const schema = {
    type: 'object',
    properties: {
      target_markup: { type: 'number', title: 'Markup (0,3 = 30%)' },
      japServiceIds: { type: 'array', items: { type: 'integer' } },
      bonusTiers: { type: 'array', prefixItems: [{ type: 'object', properties: { minIdr: { type: 'integer', title: 'Mulai dari (Rp)' } } }] },
      providers: { type: 'object', additionalProperties: { anyOf: [{ type: 'null' }, { type: 'object', properties: { max_provider_cost_usd: { type: 'number', title: 'Modal maksimum (USD)' } } }] } },
    },
  }

  it('uses the title the app sends and falls back to the key in words', () => {
    expect(leafLabel(schema, ['target_markup'])).toBe('Markup (0,3 = 30%)')
    expect(leafLabel(schema, ['japServiceIds', 1])).toBe('jap service ids · #2')
    expect(leafLabel(schema, ['bonusTiers', 0, 'minIdr'])).toBe('bonus tiers · #1 · Mulai dari (Rp)')
    expect(leafLabel(schema, ['providers', 'grizzly-sms', 'max_provider_cost_usd'])).toBe('providers · grizzly sms · Modal maksimum (USD)')
    expect(leafLabel(undefined, ['min_profit_idr'])).toBe('min profit idr')
    expect(leafLabel(schema, [])).toBe('nilai')
  })

  it('reads pickable list fields from the app\'s x-options and drops malformed options', () => {
    const picker = {
      type: 'object',
      properties: {
        japServiceIds: {
          type: 'array', maxItems: 200, title: 'ID layanan JAP', items: { type: 'integer' },
          'x-options': [{ value: 6012, label: 'Instagram Followers', group: 'Instagram · Followers', note: 'jual rp20.700/1000' }, { value: 7, label: '' }, { label: 'no value' }, { value: 8, label: 'Bare' }],
        },
        target_markup: { type: 'number', 'x-options': [{ value: 1, label: 'not a list' }] },
      },
    }
    expect(choiceFields(picker)).toEqual([{
      key: 'japServiceIds', title: 'ID layanan JAP', max: 200,
      options: [
        { value: 6012, label: 'Instagram Followers', group: 'Instagram · Followers', note: 'jual rp20.700/1000' },
        { value: 8, label: 'Bare', group: '', note: '' },
      ],
    }])
    expect(choiceFields(schema)).toEqual([])
    expect(choiceFields(undefined)).toEqual([])
    expect(z.fromJSONSchema(picker as Parameters<typeof z.fromJSONSchema>[0]).safeParse({ japServiceIds: [6012], target_markup: 1 }).success).toBe(true)
  })

  it('reads the dotted keys diffSettings reports', () => {
    expect(keyLabel(schema, 'bonusTiers.0.minIdr')).toBe('bonus tiers · #1 · Mulai dari (Rp)')
    expect(keyLabel(schema, 'nilai')).toBe('nilai')
  })
})
