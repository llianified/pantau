import { cookies } from 'next/headers'
import { Dashboard } from '@/components/dashboard/dashboard'
import { parseHubTab } from '@/components/dashboard/hub-pages'
import { SetupNotice } from '@/components/setup-notice'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'
import { missingDatabaseEnv } from '@/lib/sources'
import { getStats, statsForViewer } from '@/lib/stats'
import type { Stats } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  const initialTab = parseHubTab((await searchParams).tab, role === 'partner')
  const missing = missingDatabaseEnv()
  if (missing.length > 0) return <SetupNotice missing={missing} />

  let initial: Stats | null = null
  let initialError: string | null = null
  try {
    initial = statsForViewer(await getStats(), role)
  } catch (error) {
    console.error('[page] initial stats failed:', error)
    initialError = error instanceof Error ? error.message : 'Gagal memuat data'
  }

  return <Dashboard initial={initial} initialError={initialError} initialTab={initialTab} />
}
