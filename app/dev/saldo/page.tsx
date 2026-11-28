import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BalanceView } from '@/components/balances/balance-view'
import { DEV_PREVIEW_API_PREFIX, isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockBalanceAnalytics } from '@/lib/mock-balances'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Analitik saldo',
  robots: { index: false, follow: false },
}

export default function DevSaldoPage() {
  if (!isDevPreviewEnabled()) notFound()

  return (
    <BalanceView
      initial={createMockBalanceAnalytics()}
      initialError={null}
      endpoint={`${DEV_PREVIEW_API_PREFIX}saldo`}
      preview
    />
  )
}
