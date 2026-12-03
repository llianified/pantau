import 'server-only'
import { appSettingsResponseSchema, readAppBody, settingsEndpoint } from '@/lib/atur-calc'
import { pantauHeaders } from '@/lib/atur-sign'
import type { AppSettings, SettingsApp } from '@/lib/atur-types'

const TIMEOUT_MS = 10_000

const ENV: Record<SettingsApp, { url: string; token: string }> = {
  ping: { url: 'PING_SETTINGS_URL', token: 'PING_SETTINGS_TOKEN' },
  nokosly: { url: 'NOKOSLY_SETTINGS_URL', token: 'NOKOSLY_SETTINGS_TOKEN' },
}

const NAME: Record<SettingsApp, string> = { ping: 'Ping', nokosly: 'Nokosly' }

export class AppSettingsError extends Error {
  constructor(
    message: string,
    readonly conflict = false,
  ) {
    super(message)
    this.name = 'AppSettingsError'
  }
}

function config(app: SettingsApp) {
  const url = settingsEndpoint(process.env[ENV[app].url])
  const token = process.env[ENV[app].token]
  const missing = [...(url ? [] : [ENV[app].url]), ...(token ? [] : [ENV[app].token])]
  return url && token ? { url, token, missing } : { url: null, token: null, missing }
}

/** The only path from pantau to ping and nokosly that writes: their own settings endpoint, signed per request. */
async function call(app: SettingsApp, method: 'GET' | 'POST', payload?: unknown) {
  const { url, token, missing } = config(app)
  if (!url || !token) throw new AppSettingsError(`${missing.join(' + ')} belum diisi`)
  const body = payload === undefined ? '' : JSON.stringify(payload)

  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: {
        ...pantauHeaders(token, body),
        accept: 'application/json',
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body || undefined,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    throw new AppSettingsError(timedOut ? 'tidak menjawab dalam 10 detik' : 'tidak bisa dihubungi')
  }

  const json: unknown = await response.json().catch(() => null)
  const result = readAppBody(response.ok, response.status, json)
  if (!result.ok) throw new AppSettingsError(result.message, response.status === 409)
  return result.data
}

const reason = (error: unknown) => (error instanceof AppSettingsError ? error.message : 'kesalahan tak terduga')

export async function readAppSettings(app: SettingsApp): Promise<AppSettings> {
  const { missing } = config(app)
  if (missing.length > 0) return { app, status: 'unconfigured', missing }
  try {
    const parsed = appSettingsResponseSchema.safeParse(await call(app, 'GET'))
    if (!parsed.success) return { app, status: 'error', error: `Gagal baca setting ${NAME[app]}: bentuk respons tidak dikenal` }
    return { app, status: 'ok', groups: parsed.data.groups, history: parsed.data.history }
  } catch (error) {
    if (!(error instanceof AppSettingsError)) console.error(`[atur] read ${app} failed:`, error)
    return { app, status: 'error', error: `Gagal baca setting ${NAME[app]}: ${reason(error)}` }
  }
}

export async function writeAppSetting(
  app: SettingsApp,
  write: { group: string; requestId: string; value: unknown; expected: unknown; reason: string },
): Promise<unknown> {
  try {
    const data = await call(app, 'POST', {
      group: write.group,
      requestId: write.requestId,
      input: { value: write.value, expected: write.expected, reason: write.reason },
    })
    return data && typeof data === 'object' && 'value' in data ? data.value : null
  } catch (error) {
    if (!(error instanceof AppSettingsError)) console.error(`[atur] write ${app} failed:`, error)
    throw new AppSettingsError(`Gagal ubah setting ${NAME[app]}: ${reason(error)}`, error instanceof AppSettingsError && error.conflict)
  }
}
