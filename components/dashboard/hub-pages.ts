export type HubPage = 'dashboard' | 'order' | 'topup' | 'saldo' | 'posisi' | 'kas' | 'investasi' | 'atur'

/**
 * `partner` marks the pages a partner account may open (each with its figures masked, see lib/partner-access.ts);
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
  {
    id: 'posisi', label: 'posisi', href: '/posisi', devHref: '/dev/posisi', path: '~/posisi', blurb: 'defisit, pelunasan, dan kas',
    partner: true,
  },
  { id: 'kas', label: 'kas', href: '/kas', devHref: '/dev/kas', path: '~/kas', blurb: 'cocokkan kas dengan saldo rekening' },
  {
    id: 'investasi', label: 'investasi', href: '/investasi', devHref: '/dev/investasi', path: '~/investasi',
    blurb: 'modal partner dan komisinya', partner: true,
  },
  { id: 'atur', label: 'atur', href: '/atur', devHref: '/dev/atur', path: '~/atur', blurb: 'setting bisnis ping dan nokosly' },
]

export const HUB_TABS = [
  { id: 'hari-ini', label: 'hari ini' },
  { id: 'proyek', label: 'proyek' },
  { id: 'grafik', label: 'grafik' },
  { id: 'saldo', label: 'saldo' },
  { id: 'keuangan', label: 'uang' },
  { id: 'pembeli', label: 'pembeli' },
] as const

export type HubTabId = (typeof HUB_TABS)[number]['id']

/**
 * A partner sees every hub tab; user balance amounts, keuangan's topup amounts and pembeli's margin rupiah show masked.
 */
const PARTNER_TAB_IDS: readonly HubTabId[] = ['hari-ini', 'proyek', 'grafik', 'saldo', 'keuangan', 'pembeli']

export function hubTabsFor(partner: boolean) {
  return partner ? HUB_TABS.filter((tab) => PARTNER_TAB_IDS.includes(tab.id)) : HUB_TABS
}

export function parseHubTab(value: string | string[] | undefined, partner = false): HubTabId {
  const raw = Array.isArray(value) ? value[0] : value
  const tabs = hubTabsFor(partner)
  return tabs.find((t) => t.id === raw)?.id ?? tabs[0].id
}
