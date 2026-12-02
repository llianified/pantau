import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Dashboard } from '@/components/dashboard/dashboard'
import { parseHubTab } from '@/components/dashboard/hub-pages'
import { ViewerProvider } from '@/components/viewer-context'
import { isDevPreviewEnabled, previewEndpoint, previewRole } from '@/lib/dev-preview'
import { createMockStats } from '@/lib/mock-stats'
import { statsForViewer } from '@/lib/stats'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Pantau Hub',
  robots: { index: false, follow: false },
}

export default async function DevPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[]; as?: string | string[] }>
}) {
  if (!isDevPreviewEnabled()) notFound()
  const params = await searchParams
  const role = previewRole(params.as)
  const initialTab = parseHubTab(params.tab, role === 'partner')

  return (
    <ViewerProvider role={role}>
      <Dashboard
        initial={statsForViewer(createMockStats(), role)}
        initialError={null}
        endpoint={previewEndpoint('stats', role)}
        financeEndpoint={previewEndpoint('keuangan', role)}
        busyEndpoint={previewEndpoint('jam-ramai', role)}
        buyersEndpoint={previewEndpoint('pembeli', role)}
        preview
        initialTab={initialTab}
      />
    </ViewerProvider>
  )
}
