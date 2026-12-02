import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PayoffView } from '@/components/payoff/payoff-view'
import { ViewerProvider } from '@/components/viewer-context'
import { isDevPreviewEnabled, previewEndpoint, previewRole } from '@/lib/dev-preview'
import { createMockPayoff } from '@/lib/mock-payoff'
import { payoffForViewer } from '@/lib/payoff-viewer'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Posisi Usaha',
  robots: { index: false, follow: false },
}

export default async function DevPosisiPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string | string[] }>
}) {
  if (!isDevPreviewEnabled()) notFound()
  const role = previewRole((await searchParams).as)

  return (
    <ViewerProvider role={role}>
      <PayoffView
        initial={payoffForViewer(createMockPayoff(), role)}
        initialError={null}
        endpoint={previewEndpoint('posisi', role)}
        preview
      />
    </ViewerProvider>
  )
}
