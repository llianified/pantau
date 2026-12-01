import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BalanceView } from '@/components/balances/balance-view'
import { ViewerProvider } from '@/components/viewer-context'
import { balancesForViewer } from '@/lib/balance-viewer'
import { isDevPreviewEnabled, previewEndpoint, previewRole } from '@/lib/dev-preview'
import { createMockBalanceAnalytics } from '@/lib/mock-balances'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Analitik saldo',
  robots: { index: false, follow: false },
}

export default async function DevSaldoPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string | string[] }>
}) {
  if (!isDevPreviewEnabled()) notFound()
  const role = previewRole((await searchParams).as)

  return (
    <ViewerProvider role={role}>
      <BalanceView
        initial={balancesForViewer(createMockBalanceAnalytics(), role)}
        initialError={null}
        endpoint={previewEndpoint('saldo', role)}
        preview
      />
    </ViewerProvider>
  )
}
