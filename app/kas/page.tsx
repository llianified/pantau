import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { KasView } from '@/components/kas/kas-view'
import { SetupNotice } from '@/components/setup-notice'
import type { CashChecks } from '@/lib/cash-check-types'
import { getCashChecks } from '@/lib/cash-checks'
import { PARTNER_HOME } from '@/lib/partner-access'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'
import { missingDatabaseEnv } from '@/lib/sources'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Pencocokan Kas — Pantau Hub',
  description: 'Cocokkan saldo rekening dengan perkiraan kas dari posisi usaha, dan lacak selisihnya tiap minggu.',
  robots: { index: false, follow: false },
}

export default async function KasPage() {
  // Owner-only: the proxy already keeps partners out; this guards the page if that list ever changes.
  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  if (role !== 'owner') redirect(PARTNER_HOME)

  const missing = [...missingDatabaseEnv(), ...(process.env.PANTAU_DATABASE_URL ? [] : ['PANTAU_DATABASE_URL'])]
  if (missing.length > 0) return <SetupNotice missing={missing} withPantau />

  let initial: CashChecks | null = null
  let initialError: string | null = null
  try {
    initial = await getCashChecks()
  } catch (error) {
    console.error('[kas page] initial load failed:', error)
    initialError = error instanceof Error ? error.message : 'Gagal memuat data'
  }

  return <KasView initial={initial} initialError={initialError} />
}
