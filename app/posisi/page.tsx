import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { PayoffView } from '@/components/payoff/payoff-view'
import { SetupNotice } from '@/components/setup-notice'
import { getPayoff } from '@/lib/payoff'
import type { Payoff } from '@/lib/payoff-types'
import { payoffForViewer } from '@/lib/payoff-viewer'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'
import { missingDatabaseEnv } from '@/lib/sources'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Posisi Usaha — Pantau Hub',
  description: 'Posisi usaha sejak titik awal: sisa defisit, progres pelunasan, pembagian margin bersih, dan perkiraan kas.',
  robots: { index: false, follow: false },
}

export default async function PosisiPage() {
  const missing = missingDatabaseEnv()
  if (missing.length > 0) return <SetupNotice missing={missing} />

  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  let initial: Payoff | null = null
  let initialError: string | null = null
  try {
    initial = payoffForViewer(await getPayoff(), role)
  } catch (error) {
    console.error('[posisi page] initial payoff failed:', error)
    initialError = error instanceof Error ? error.message : 'Gagal memuat data'
  }

  return <PayoffView initial={initial} initialError={initialError} />
}
