import type { Metadata } from 'next'
import { BalanceView } from '@/components/balances/balance-view'
import { SetupNotice } from '@/components/setup-notice'
import type { BalanceAnalytics } from '@/lib/balance-types'
import { getBalanceAnalytics } from '@/lib/balances'
import { missingDatabaseEnv } from '@/lib/sources'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Analitik saldo — Ping + Nokosly',
  description: 'Sebaran saldo user Ping dan Nokosly berdasarkan aktivitas terakhir dan ukuran saldo.',
  robots: { index: false, follow: false },
}

export default async function SaldoPage() {
  const missing = missingDatabaseEnv()
  if (missing.length > 0) return <SetupNotice missing={missing} />

  let initial: BalanceAnalytics | null = null
  let initialError: string | null = null
  try {
    initial = await getBalanceAnalytics()
  } catch (error) {
    console.error('[saldo page] initial analytics failed:', error)
    initialError = error instanceof Error ? error.message : 'Gagal memuat analitik saldo'
  }

  return <BalanceView initial={initial} initialError={initialError} />
}
