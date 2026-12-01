import { describe, expect, it } from 'vitest'
import { depositAccounts } from '@/lib/profit-sharing'

describe('depositAccounts', () => {
  it("pools each friend in the account Ping names, the default one when a deposit names none", () => {
    const accounts = depositAccounts({ provider: 'vak-sms', providers: ['vak-sms', 'smsbower'] })
    expect(accounts).toMatchObject({ perFriend: true, labels: ['VAK-SMS', 'Smsbower'] })
    expect(accounts.of('smsbower')).toEqual({ provider: 'smsbower', providerLabel: 'Smsbower' })
    expect(accounts.of(undefined)).toEqual({ provider: 'vak', providerLabel: 'VAK-SMS' })
  })

  it("names Ping's all-provider deposits as every provider", () => {
    const accounts = depositAccounts({ provider: 'vak-sms', providers: ['vak-sms', 'all'] })
    expect(accounts.labels).toEqual(['VAK-SMS', 'Semua provider'])
    expect(accounts.of('all')).toEqual({ provider: 'all', providerLabel: 'Semua provider' })
  })

  it('falls back to SHARING_PROVIDERS as one shared pool for Ping deploys without per-friend accounts', () => {
    const accounts = depositAccounts({})
    expect(accounts).toMatchObject({ perFriend: false, ids: ['vak-sms'], labels: ['VAK-SMS'] })
    expect(accounts.of(undefined)).toEqual({ provider: undefined, providerLabel: 'VAK-SMS' })
  })
})
