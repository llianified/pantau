import 'server-only'
import { readAppSettings } from '@/lib/app-settings'
import { type AturData, SETTINGS_APPS } from '@/lib/atur-types'
import { listSettingChanges } from '@/lib/setting-changes-store'

/** Values always come straight from each app, so a change made outside pantau shows as it is. */
export async function getAturData(): Promise<AturData> {
  const [apps, changes] = await Promise.all([Promise.all(SETTINGS_APPS.map(readAppSettings)), listSettingChanges()])
  return { generatedAt: new Date().toISOString(), apps, changes }
}
