export type HubPage = 'dashboard' | 'order' | 'topup' | 'saldo' | 'gaji' | 'bagi'

export const HUB_PAGES: { id: HubPage; label: string; href: string; devHref: string; path: string; ownerOnly?: boolean }[] = [
  { id: 'dashboard', label: 'hub', href: '/', devHref: '/dev', path: '~/hub' },
  { id: 'order', label: 'order', href: '/orders', devHref: '/dev/orders', path: '~/order' },
  { id: 'topup', label: 'topup', href: '/topups', devHref: '/dev/topups', path: '~/topup' },
  { id: 'saldo', label: 'saldo', href: '/saldo', devHref: '/dev/saldo', path: '~/saldo' },
  { id: 'gaji', label: 'gaji', href: '/gaji', devHref: '/dev/gaji', path: '~/gaji', ownerOnly: true },
  { id: 'bagi', label: 'bagi', href: '/bagi-hasil', devHref: '/dev/bagi-hasil', path: '~/bagi-hasil' },
]

export const HUB_TABS = [
  { id: 'hari-ini', label: 'hari ini' },
  { id: 'proyek', label: 'proyek' },
  { id: 'grafik', label: 'grafik' },
  { id: 'saldo', label: 'saldo' },
] as const

export type HubTabId = (typeof HUB_TABS)[number]['id']

export function parseHubTab(value: string | string[] | undefined): HubTabId {
  const raw = Array.isArray(value) ? value[0] : value
  return HUB_TABS.find((t) => t.id === raw)?.id ?? 'hari-ini'
}
