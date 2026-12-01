import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { SetupNotice } from '@/components/setup-notice'
import { TopupFeedView } from '@/components/topups/topup-feed'
import { missingDatabaseEnv } from '@/lib/sources'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'
import { DEFAULT_TOPUP_QUERY, type TopupFeed } from '@/lib/topup-types'
import { topupFeedForViewer } from '@/lib/topup-viewer'
import { getTopupFeed } from '@/lib/topups'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Topup live — Ping + Nokosly',
  description: 'Feed topup QRIS gabungan Ping dan Nokosly secara realtime.',
  robots: { index: false, follow: false },
}

export default async function TopupsPage() {
  const missing = missingDatabaseEnv()
  if (missing.length > 0) return <SetupNotice missing={missing} />

  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  let initial: TopupFeed | null = null
  let initialError: string | null = null
  try {
    initial = topupFeedForViewer(await getTopupFeed(DEFAULT_TOPUP_QUERY), role)
  } catch (error) {
    console.error('[topups page] initial feed failed:', error)
    initialError = error instanceof Error ? error.message : 'Gagal memuat topup'
  }

  return <TopupFeedView initial={initial} initialError={initialError} />
}
