import { z } from 'zod'
import { SETTINGS_APPS, type SettingGroup } from '@/lib/atur-types'

export type Leaf = string | number | boolean | null
export type LeafPath = readonly (string | number)[]
export type LeafEntry = { path: LeafPath; key: string; value: Leaf }
export type LeafChange = { key: string; before: Leaf | undefined; after: Leaf | undefined }

/** Values above this size are not settings anyone types by hand; the app's own body limit is the real cap. */
export const MAX_SETTING_JSON_LENGTH = 32_000
export const MAX_REASON_LENGTH = 240

export function isLeaf(value: unknown): value is Leaf {
  return value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
}

export function pathKey(path: LeafPath) {
  return path.length === 0 ? 'nilai' : path.join('.')
}

/** Every primitive inside a setting, keyed by its dotted path (`bonusTiers.0.minIdr`). */
export function flattenLeaves(value: unknown, path: LeafPath = []): LeafEntry[] {
  if (isLeaf(value)) return [{ path, key: pathKey(path), value }]
  if (Array.isArray(value)) return value.flatMap((item, index) => flattenLeaves(item, [...path, index]))
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => flattenLeaves(item, [...path, key]))
  }
  return []
}

export function setAtPath(value: unknown, path: LeafPath, leaf: Leaf): unknown {
  if (path.length === 0) return leaf
  const [head, ...rest] = path
  if (Array.isArray(value) && typeof head === 'number') {
    const copy = [...value]
    copy[head] = setAtPath(copy[head], rest, leaf)
    return copy
  }
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  return { ...record, [head]: setAtPath(record[String(head)], rest, leaf) }
}

export function diffSettings(before: unknown, after: unknown): LeafChange[] {
  const a = new Map(flattenLeaves(before).map((entry) => [entry.key, entry.value]))
  const b = new Map(flattenLeaves(after).map((entry) => [entry.key, entry.value]))
  const keys = [...new Set([...a.keys(), ...b.keys()])]
  return keys
    .filter((key) => a.has(key) !== b.has(key) || a.get(key) !== b.get(key))
    .map((key) => ({ key, before: a.get(key), after: b.get(key) }))
}

const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 6 })

export function formatLeaf(value: Leaf | undefined) {
  if (value === undefined) return '—'
  if (value === null) return 'kosong'
  if (typeof value === 'boolean') return value ? 'on' : 'off'
  if (typeof value === 'number') return number.format(value).replace('-', '−')
  return value === '' ? '""' : value
}

const schemaObject = (value: unknown): Record<string, unknown> | undefined => (
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined
)

export function isNullableTextField(schema: unknown, path: LeafPath): boolean {
  let field = schemaObject(schema)
  for (const part of path) {
    field = schemaObject(typeof part === 'number' ? field?.items : schemaObject(field?.properties)?.[part])
  }
  if (!field) return false
  const variants = field.anyOf ?? field.oneOf
  const types = [field, ...(Array.isArray(variants) ? variants.map(schemaObject) : [])].flatMap((node) => node?.type ?? [])
  return types.includes('string') && types.includes('null') && !types.includes('number') && !types.includes('integer')
}

const asIndex = (part: string | number) => typeof part === 'number' ? part : /^\d+$/.test(part) ? Number(part) : undefined

/** The schema node one step down `part`, through nullable unions, tuples, lists and record maps. */
function childSchema(node: Record<string, unknown> | undefined, part: string | number) {
  if (!node) return undefined
  const unions = [node.anyOf, node.oneOf].flatMap((list) => (Array.isArray(list) ? list.map(schemaObject) : []))
  const index = asIndex(part)
  for (const variant of [node, ...unions]) {
    if (!variant) continue
    if (index !== undefined) {
      const item = (Array.isArray(variant.prefixItems) ? schemaObject(variant.prefixItems[index]) : undefined) ?? schemaObject(variant.items)
      if (item) return item
    }
    const named = schemaObject(schemaObject(variant.properties)?.[String(part)]) ?? schemaObject(variant.additionalProperties)
    if (named) return named
  }
  return undefined
}

/** `japServiceIds` → `jap service ids`, `min_profit_idr` → `min profit idr`: the fallback when the app sends no title. */
export function humanizeKey(key: string) {
  return key.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase()
}

/** A field's readable name: each step's schema `title` from the app, else its key in words; list items by position. */
export function leafLabel(schema: unknown, path: LeafPath) {
  if (path.length === 0) return 'nilai'
  let node = schemaObject(schema)
  return path.map((part) => {
    node = childSchema(node, part)
    const index = asIndex(part)
    if (index !== undefined) return `#${index + 1}`
    const title = typeof node?.title === 'string' ? node.title.trim() : ''
    return title || humanizeKey(String(part))
  }).join(' · ')
}

/** The field's own name for compact summaries; a bare list item keeps its list's name (`id layanan jap · #1`). */
export function leafShortLabel(schema: unknown, path: LeafPath) {
  const parts = leafLabel(schema, path).split(' · ')
  return parts.slice(asIndex(path.at(-1) ?? '') === undefined ? -1 : -2).join(' · ')
}

export type ChoiceValue = string | number
export type FieldChoice = { value: ChoiceValue; label: string; group: string; note: string }
export type ChoiceField = { key: string; title: string; options: FieldChoice[]; max: number | null }

const MAX_FIELD_CHOICES = 5_000
const fieldChoiceSchema = z.object({
  value: z.union([z.number(), z.string().max(200)]),
  label: z.string().trim().min(1).max(300),
  group: z.string().trim().max(120).catch(''),
  note: z.string().trim().max(300).catch(''),
})

/** Top-level list fields the app annotates with `x-options`: pantau edits them by picking, not by typing IDs. */
export function choiceFields(schema: unknown): ChoiceField[] {
  const properties = schemaObject(schemaObject(schema)?.properties)
  if (!properties) return []
  return Object.entries(properties).flatMap(([key, raw]) => {
    const node = schemaObject(raw)
    const options = node?.type === 'array' && Array.isArray(node['x-options']) ? node['x-options'] : undefined
    if (!node || !options) return []
    const title = typeof node.title === 'string' && node.title.trim() ? node.title.trim() : humanizeKey(key)
    return [{
      key,
      title,
      options: options.slice(0, MAX_FIELD_CHOICES).flatMap((option) => {
        const parsed = fieldChoiceSchema.safeParse(option)
        return parsed.success ? [parsed.data] : []
      }),
      max: typeof node.maxItems === 'number' ? node.maxItems : null,
    }]
  })
}

/** Same as `leafLabel` for a dotted key from `diffSettings`. */
export function keyLabel(schema: unknown, key: string) {
  return key === 'nilai' ? 'nilai' : leafLabel(schema, key.split('.'))
}

/** How an edited text field turns back into the setting's type; booleans use a toggle and never come through here. */
export function parseLeafInput(raw: string, original: Leaf, nullableText = false): { ok: true; value: Leaf } | { ok: false } {
  const text = raw.trim()
  if (nullableText) return { ok: true, value: text ? raw : null }
  if (typeof original === 'string') return { ok: true, value: raw }
  if (original === null && text === '') return { ok: true, value: null }
  const normalized = text.replace(/\s/g, '').replace(',', '.')
  if (/^[−-]?\d+(\.\d+)?$/.test(normalized)) return { ok: true, value: Number(normalized.replace('−', '-')) }
  if (original === null) return { ok: true, value: raw }
  return { ok: false }
}

const validators = new WeakMap<object, z.ZodType | null>()

function validatorFor(schema: unknown): z.ZodType | null {
  if (!schema || typeof schema !== 'object') return null
  if (!validators.has(schema)) {
    try {
      validators.set(schema, z.fromJSONSchema(schema as Parameters<typeof z.fromJSONSchema>[0]))
    } catch {
      validators.set(schema, null)
    }
  }
  return validators.get(schema) ?? null
}

/** The first way `value` breaks the app's own schema, or null; pantau applies the same limits before sending. */
export function schemaError(schema: unknown, value: unknown): string | null {
  const validator = validatorFor(schema)
  if (!validator) return 'Skema dari app tidak bisa dibaca.'
  const result = validator.safeParse(value)
  if (result.success) return null
  const issue = result.error.issues[0]
  return `${issue ? pathKey(issue.path as LeafPath) : 'nilai'}: ${issue?.message ?? 'tidak valid'}`
}

export const saveSettingSchema = z
  .strictObject({
    app: z.enum(SETTINGS_APPS),
    group: z.string().min(1).max(128).regex(/^[a-z0-9][a-z0-9:_-]*$/i),
    value: z.json(),
    expected: z.json(),
    reason: z.string().trim().max(MAX_REASON_LENGTH, `Alasan maksimal ${MAX_REASON_LENGTH} karakter.`),
  })
  .refine(
    (input) => JSON.stringify(input.value).length + JSON.stringify(input.expected).length <= MAX_SETTING_JSON_LENGTH,
    'Nilai setting terlalu besar.',
  )

export function readOnlyFields(schema: unknown): string[] {
  const properties = schemaObject(schemaObject(schema)?.properties)
  return properties ? Object.keys(properties).filter((key) => schemaObject(properties[key])?.readOnly === true) : []
}

/** Checks a save against the group the app reports right now; null means it can be sent. */
export function validateSave(input: { value: unknown; expected: unknown }, group: SettingGroup | undefined) {
  if (!group) return 'Grup setting tidak dikenal di app.'
  if (group.operation === 'refresh') return null
  if (diffSettings(input.expected, input.value).length === 0) return 'Tidak ada yang berubah.'
  const problem = schemaError(group.schema, input.value)
  if (problem) return problem
  const read = (value: unknown, key: string) => value && typeof value === 'object' && Object.hasOwn(value, key)
    ? (value as Record<string, unknown>)[key]
    : undefined
  const immutable = readOnlyFields(group.schema).find((key) => JSON.stringify(read(input.expected, key)) !== JSON.stringify(read(input.value, key)))
  return immutable ? `${immutable}: tidak dapat diubah.` : null
}

/** ping answers `{ ok, data }` or `{ ok: false, error: { message } }`; a bare JSON body is taken as data when 2xx. */
export function readAppBody(ok: boolean, status: number, body: unknown): { ok: true; data: unknown } | { ok: false; message: string } {
  if (body && typeof body === 'object' && 'ok' in body) {
    const envelope = body as { ok: unknown; data?: unknown; error?: { message?: unknown } }
    if (envelope.ok === true) return { ok: true, data: envelope.data }
    const message = envelope.error?.message
    return { ok: false, message: typeof message === 'string' && message ? message : `HTTP ${status}` }
  }
  return ok && body !== null ? { ok: true, data: body } : { ok: false, message: `HTTP ${status}` }
}

const groupSchema = z.object({
  id: z.string().min(1).max(128),
  label: z.string().max(160),
  schema: z.unknown(),
  operation: z.enum(['edit', 'refresh']).catch('edit'),
  value: z.unknown(),
  updatedAt: z.string().nullable().catch(null),
  updatedBy: z.string().max(40).nullable().catch(null),
})

const revisionSchema = z.object({
  id: z.uuid(),
  group: saveSettingSchema.shape.group,
  changedAt: z.iso.datetime(),
  before: z.json(),
  after: z.json(),
})

export const appSettingsResponseSchema = z.object({
  groups: z.array(groupSchema).max(300),
  history: z.array(revisionSchema).max(30).catch([]).optional(),
})

/** The full endpoint URL; https only (plain http just for localhost), no query or credentials, which the app rejects. */
export function settingsEndpoint(raw: string | undefined): URL | null {
  if (!raw) return null
  try {
    const url = new URL(raw)
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
    if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return null
    if (url.search || url.hash || url.username || url.password) return null
    return url
  } catch {
    return null
  }
}
