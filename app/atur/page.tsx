import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { AturView } from '@/components/atur/atur-view'
import { SetupNotice } from '@/components/setup-notice'
import { getAturData } from '@/lib/atur'
import type { AturData } from '@/lib/atur-types'
import { PARTNER_HOME } from '@/lib/partner-access'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'
import { missingDatabaseEnv } from '@/lib/sources'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Atur Setting — Pantau Hub',
  description: 'Ubah setting bisnis ping dan nokosly dari satu tempat, lengkap dengan riwayat perubahannya.',
  robots: { index: false, follow: false },
}

export default async function AturPage() {
  // Owner-only: the proxy keeps partners out; this guards the page if that list ever changes.
  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  if (role !== 'owner') redirect(PARTNER_HOME)

  const missing = [...missingDatabaseEnv(), ...(process.env.PANTAU_DATABASE_URL ? [] : ['PANTAU_DATABASE_URL'])]
  if (missing.length > 0) return <SetupNotice missing={missing} withPantau />

  let initial: AturData | null = null
  let initialError: string | null = null
  try {
    initial = await getAturData()
  } catch (error) {
    console.error('[atur page] initial load failed:', error)
    initialError = error instanceof Error ? error.message : 'Gagal memuat data'
  }

  return <AturView initial={initial} initialError={initialError} />
}
