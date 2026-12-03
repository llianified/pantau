export const SETTINGS_APPS = ['ping', 'nokosly'] as const
export type SettingsApp = (typeof SETTINGS_APPS)[number]

/** One group of business settings as the app's service endpoint reports it; `schema` is its JSON Schema (input side). */
export type SettingGroup = {
  id: string
  label: string
  schema: unknown
  /** `refresh` groups take no value: saving asks the app to run the action (e.g. fetch the market fx rate). */
  operation: 'edit' | 'refresh'
  value: unknown
  updatedAt: string | null
  /** `pantau`, `admin lokal` (changed outside pantau), `otomatis`, or null when unknown. */
  updatedBy: string | null
}

export type AppSettingRevision = { id: string; group: string; changedAt: string; before: unknown; after: unknown }

export type AppSettings =
  | { app: SettingsApp; status: 'ok'; groups: SettingGroup[]; history?: AppSettingRevision[] }
  | { app: SettingsApp; status: 'unconfigured'; missing: string[] }
  | { app: SettingsApp; status: 'error'; error: string }

export type SettingChangeResult = 'pending' | 'ok' | 'gagal'

/** A row of pantau's own `setting_changes` audit, written before the app is called. */
export type SettingChange = {
  id: number
  changedAt: string
  app: SettingsApp
  group: string
  before: unknown
  after: unknown
  reason: string | null
  result: SettingChangeResult
  error: string | null
}

export type AturData = { generatedAt: string; apps: AppSettings[]; changes: SettingChange[] }

export type SaveSettingInput = { app: SettingsApp; group: string; value: unknown; expected: unknown; reason: string }
export type SaveSettingResult = { error: string | null; value: unknown }
