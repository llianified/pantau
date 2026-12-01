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
  title: 'Gaji & Pelunasan — Pantau Hub',
  description: 'Gaji harian yang boleh diambil dan progres pelunasan defisit sejak titik awal.',
  robots: { index: false, follow: false },
}

export default async function GajiPage() {
  const missing = missingDatabaseEnv()
  if (missing.length > 0) return <SetupNotice missing={missing} />

  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  let initial: Payoff | null = null
  let initialError: string | null = null
  try {
    initial = payoffForViewer(await getPayoff(), role)
  } catch (error) {
    console.error('[gaji page] initial payoff failed:', error)
    initialError = error instanceof Error ? error.message : 'Gagal memuat data'
  }

  return <PayoffView initial={initial} initialError={initialError} />
}
