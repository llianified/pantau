'use server'

import { randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'
import { AppSettingsError, readAppSettings, writeAppSetting } from '@/lib/app-settings'
import { saveSettingSchema, validateSave } from '@/lib/atur-calc'
import type { SaveSettingResult } from '@/lib/atur-types'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'
import { insertPendingChange, markChange } from '@/lib/setting-changes-store'

const failed = (error: string): SaveSettingResult => ({ error, value: null })

async function isOwner() {
  return (await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)) === 'owner'
}

/**
 * Validates against the group the app reports at save time (never only what the browser held), records the change as
 * pending in pantau, then asks the app to apply it. The app re-validates, checks `expected` and writes its own audit.
 */
export async function saveSetting(raw: unknown): Promise<SaveSettingResult> {
  if (!(await isOwner())) return failed('Hanya pengelola yang bisa mengubah setting.')

  const parsed = saveSettingSchema.safeParse(raw)
  if (!parsed.success) return failed(parsed.error.issues[0]?.message ?? 'Permintaan tidak valid.')
  const input = parsed.data

  const current = await readAppSettings(input.app)
  if (current.status === 'unconfigured') return failed(`Isi ${current.missing.join(' + ')} dulu.`)
  if (current.status === 'error') return failed(current.error)
  const group = current.groups.find((item) => item.id === input.group)
  const problem = validateSave(input, group)
  if (problem || !group) return failed(problem ?? 'Grup setting tidak dikenal di app.')

  const refresh = group.operation === 'refresh'
  const value = refresh ? {} : input.value
  const expected = refresh ? {} : input.expected
  const requestId = randomUUID()

  try {
    await insertPendingChange({
      app: input.app,
      group: group.id,
      before: refresh ? group.value : expected,
      after: refresh ? null : value,
      reason: input.reason,
      requestId,
    })
  } catch (error) {
    console.error('[atur] audit insert failed:', error)
    return failed('Gagal mencatat perubahan di pantau, setting tidak dikirim.')
  }

  try {
    const stored = await writeAppSetting(input.app, { group: group.id, requestId, value, expected, reason: input.reason })
    await markChange(requestId, 'ok', { after: stored ?? undefined }).catch((error) =>
      console.error('[atur] audit update failed after a successful write:', error),
    )
    return { error: null, value: stored }
  } catch (error) {
    const message = error instanceof AppSettingsError ? error.message : 'Gagal ubah setting.'
    await markChange(requestId, 'gagal', { error: message }).catch((auditError) =>
      console.error('[atur] audit update failed:', auditError),
    )
    return failed(message)
  }
}
