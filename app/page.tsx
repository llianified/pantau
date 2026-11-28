import { Dashboard } from '@/components/dashboard/dashboard'
import { parseHubTab } from '@/components/dashboard/hub-pages'
import { SetupNotice } from '@/components/setup-notice'
import { missingDatabaseEnv } from '@/lib/sources'
import { getStats } from '@/lib/stats'
import type { Stats } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const initialTab = parseHubTab((await searchParams).tab)
  const missing = missingDatabaseEnv()
  if (missing.length > 0) return <SetupNotice missing={missing} />

  let initial: Stats | null = null
  let initialError: string | null = null
  try {
    initial = await getStats()
  } catch (error) {
    console.error('[page] initial stats failed:', error)
    initialError = error instanceof Error ? error.message : 'Gagal memuat data'
  }

  return <Dashboard initial={initial} initialError={initialError} initialTab={initialTab} />
}
