import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import type { AppSettings } from '@/lib/atur-types'

const state = vi.hoisted(() => ({ role: 'owner' as 'owner' | 'partner' | null, calls: [] as string[] }))

vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => ({ value: 'session' }) }) }))
vi.mock('@/lib/session', () => ({ SESSION_COOKIE: 'dash_session', readSessionRole: async () => state.role }))

const settings = vi.hoisted(() => ({
  read: vi.fn<() => Promise<AppSettings>>(),
  write: vi.fn<(app: string, write: { requestId: string }) => Promise<unknown>>(),
}))
vi.mock('@/lib/app-settings', () => {
  class AppSettingsError extends Error {
    conflict = false
  }
  return {
    AppSettingsError,
    readAppSettings: () => settings.read(),
    writeAppSetting: (app: string, write: { requestId: string }) => {
      state.calls.push('write')
      return settings.write(app, write)
    },
  }
})

const store = vi.hoisted(() => ({ insert: vi.fn(), mark: vi.fn() }))
vi.mock('@/lib/setting-changes-store', () => ({
  insertPendingChange: (change: unknown) => {
    state.calls.push('insert')
    return store.insert(change)
  },
  markChange: (...args: unknown[]) => {
    state.calls.push('mark')
    return store.mark(...args)
  },
}))

const { saveSetting } = await import('@/app/atur/actions')
const { AppSettingsError } = await import('@/lib/app-settings')

const pricing: AppSettings = {
  app: 'ping',
  status: 'ok',
  groups: [
    {
      id: 'pricing',
      label: 'harga dan margin dasar',
      operation: 'edit',
      schema: z.toJSONSchema(z.object({ min_profit_idr: z.number().int().min(0) }), { io: 'input' }),
      value: { min_profit_idr: 500 },
      updatedAt: null,
      updatedBy: null,
    },
  ],
}

const input = { app: 'ping', group: 'pricing', value: { min_profit_idr: 600 }, expected: { min_profit_idr: 500 }, reason: 'naik' }

beforeEach(() => {
  state.role = 'owner'
  state.calls = []
  settings.read.mockReset().mockResolvedValue(pricing)
  settings.write.mockReset().mockResolvedValue({ value: { min_profit_idr: 600 } })
  store.insert.mockReset().mockResolvedValue(undefined)
  store.mark.mockReset().mockResolvedValue(undefined)
})

describe('saveSetting', () => {
  it('records the change as pending before calling the app, then marks it ok', async () => {
    settings.write.mockResolvedValue({ min_profit_idr: 600 })
    expect(await saveSetting(input)).toEqual({ error: null, value: { min_profit_idr: 600 } })
    expect(state.calls).toEqual(['insert', 'write', 'mark'])

    const pending = store.insert.mock.calls[0][0]
    expect(pending).toMatchObject({ app: 'ping', group: 'pricing', before: { min_profit_idr: 500 }, after: { min_profit_idr: 600 }, reason: 'naik' })
    const requestId = settings.write.mock.calls[0][1].requestId
    expect(pending.requestId).toBe(requestId)
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/)
    expect(store.mark).toHaveBeenCalledWith(requestId, 'ok', { after: { min_profit_idr: 600 } })
  })

  it('marks the change gagal when the app refuses it', async () => {
    settings.write.mockRejectedValue(new AppSettingsError('Gagal ubah setting Ping: Pengaturan sudah berubah.'))
    expect(await saveSetting(input)).toEqual({ error: 'Gagal ubah setting Ping: Pengaturan sudah berubah.', value: null })
    expect(store.mark).toHaveBeenCalledWith(expect.any(String), 'gagal', { error: 'Gagal ubah setting Ping: Pengaturan sudah berubah.' })
  })

  it('does not call the app when pantau cannot record the change', async () => {
    store.insert.mockRejectedValue(new Error('relation "setting_changes" does not exist'))
    expect((await saveSetting(input)).error).toBe('Gagal mencatat perubahan di pantau, setting tidak dikirim.')
    expect(state.calls).toEqual(['insert'])
  })

  it('refuses partners and signed-out sessions before touching anything', async () => {
    for (const role of ['partner', null] as const) {
      state.role = role
      expect((await saveSetting(input)).error).toBe('Hanya pengelola yang bisa mengubah setting.')
    }
    expect(settings.read).not.toHaveBeenCalled()
    expect(state.calls).toEqual([])
  })

  it('validates against the group the app reports, not the browser', async () => {
    expect((await saveSetting({ ...input, value: { min_profit_idr: -5 } })).error).toMatch(/^min_profit_idr:/)
    expect((await saveSetting({ ...input, group: 'unknown' })).error).toBe('Grup setting tidak dikenal di app.')
    expect((await saveSetting({ ...input, extra: true })).error).not.toBeNull()
    expect(state.calls).toEqual([])
  })

  it('reports an app that is not connected yet', async () => {
    settings.read.mockResolvedValue({ app: 'ping', status: 'unconfigured', missing: ['PING_SETTINGS_URL'] })
    expect((await saveSetting(input)).error).toBe('Isi PING_SETTINGS_URL dulu.')
  })
})
