export type HubPage = 'dashboard' | 'order' | 'topup' | 'saldo' | 'gaji' | 'investasi'

/**
 * `partner` marks the pages a friend's account may open (each with its figures masked, see lib/partner-access.ts);
 * everything else stays owner-only. `blurb` is the one-line description the hub menu prints under each path.
 */
export const HUB_PAGES: { id: HubPage; label: string; href: string; devHref: string; path: string; blurb: string; partner?: boolean }[] = [
  { id: 'dashboard', label: 'hub', href: '/', devHref: '/dev', path: '~/hub', blurb: 'margin hari ini, proyek, grafik', partner: true },
  { id: 'order', label: 'order', href: '/orders', devHref: '/dev/orders', path: '~/order', blurb: 'order masuk, realtime', partner: true },
  {
    id: 'topup', label: 'topup', href: '/topups', devHref: '/dev/topups', path: '~/topup', blurb: 'topup saldo user',
    partner: true,
  },
  {
    id: 'saldo', label: 'saldo', href: '/saldo', devHref: '/dev/saldo', path: '~/saldo', blurb: 'saldo dan umur dana user',
    partner: true,
  },
  { id: 'gaji', label: 'gaji', href: '/gaji', devHref: '/dev/gaji', path: '~/gaji', blurb: 'gaji dan pelunasan defisit' },
  {
    id: 'investasi', label: 'investasi', href: '/investasi', devHref: '/dev/investasi', path: '~/investasi',
    blurb: 'modal teman dan komisinya', partner: true,
  },
]

export const HUB_TABS = [
  { id: 'hari-ini', label: 'hari ini' },
  { id: 'proyek', label: 'proyek' },
  { id: 'grafik', label: 'grafik' },
  { id: 'saldo', label: 'saldo' },
  { id: 'keuangan', label: 'uang' },
] as const

export type HubTabId = (typeof HUB_TABS)[number]['id']

/** A friend sees every hub tab; user balance amounts show masked, keuangan shows as it is by the owner's choice. */
const PARTNER_TAB_IDS: readonly HubTabId[] = ['hari-ini', 'proyek', 'grafik', 'saldo', 'keuangan']

export function hubTabsFor(partner: boolean) {
  return partner ? HUB_TABS.filter((tab) => PARTNER_TAB_IDS.includes(tab.id)) : HUB_TABS
}

export function parseHubTab(value: string | string[] | undefined, partner = false): HubTabId {
  const raw = Array.isArray(value) ? value[0] : value
  const tabs = hubTabsFor(partner)
  return tabs.find((t) => t.id === raw)?.id ?? tabs[0].id
}
