import type { SettingChange, SettingChangeResult, SettingsApp } from '@/lib/atur-types'
import { pantauDb } from '@/lib/db'

const HISTORY_LIMIT = 50
const MAX_ERROR_LENGTH = 300

type SettingChangeRecord = {
  id: string | number
  changed_at: Date
  app: SettingsApp
  grp: string
  before: unknown
  after: unknown
  reason: string | null
  result: SettingChangeResult
  error: string | null
}

function toSettingChange(row: SettingChangeRecord): SettingChange {
  return {
    id: Number(row.id),
    changedAt: row.changed_at.toISOString(),
    app: row.app,
    group: row.grp,
    before: row.before,
    after: row.after,
    reason: row.reason,
    result: row.result,
    error: row.error,
  }
}

const json = (value: unknown) => JSON.stringify(value ?? null)

export async function listSettingChanges(): Promise<SettingChange[]> {
  const rows = await pantauDb()<SettingChangeRecord[]>`
    select id, changed_at, app, grp, before, after, reason, result, error
    from setting_changes
    order by changed_at desc, id desc
    limit ${HISTORY_LIMIT}
  `
  return rows.map(toSettingChange)
}

/** Written before the app is called, so a change that reached the app is never missing from pantau's record. */
export async function insertPendingChange(change: {
  app: SettingsApp
  group: string
  before: unknown
  after: unknown
  reason: string
  requestId: string
}) {
  await pantauDb()`
    insert into setting_changes (app, grp, before, after, reason, request_id)
    values (${change.app}, ${change.group}, ${json(change.before)}::jsonb, ${json(change.after)}::jsonb,
      ${change.reason || null}, ${change.requestId})
  `
}

/** `after` is replaced with what the app reports it stored, when it says. */
export async function markChange(requestId: string, result: Exclude<SettingChangeResult, 'pending'>, outcome: { after?: unknown; error?: string }) {
  const after = outcome.after === undefined ? null : json(outcome.after)
  await pantauDb()`
    update setting_changes
    set result = ${result},
      error = ${outcome.error ? outcome.error.slice(0, MAX_ERROR_LENGTH) : null},
      after = coalesce(${after}::jsonb, after)
    where request_id = ${requestId} and result = 'pending'
  `
}
