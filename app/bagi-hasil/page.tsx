import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { SharingView } from '@/components/sharing/sharing-view'
import { getProfitSharing, ProfitSharingSetupError, sharingForViewer } from '@/lib/profit-sharing'
import type { ProfitSharing } from '@/lib/profit-sharing-types'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Bagi Hasil — Pantau Hub',
  description: 'Investasi teman: modal yang terpakai order lewat akun provider tempat deposit (Ping + Nokosly), komisinya, dan yang belum ditransfer.',
  robots: { index: false, follow: false },
}

export default async function BagiHasilPage() {
  const role = await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)
  let initial: ProfitSharing | null = null
  let initialError: string | null = null
  let setupError = false
  try {
    initial = sharingForViewer(await getProfitSharing(), role)
  } catch (error) {
    setupError = error instanceof ProfitSharingSetupError
    if (setupError) console.warn('[bagi-hasil page] setup incomplete:', (error as Error).message)
    else console.error('[bagi-hasil page] initial load failed:', error)
    initialError = error instanceof Error ? error.message : 'Gagal memuat data'
  }

  return <SharingView initial={initial} initialError={initialError} setupError={setupError} />
}
