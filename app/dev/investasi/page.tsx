import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { SharingView } from '@/components/sharing/sharing-view'
import { ViewerProvider } from '@/components/viewer-context'
import { isDevPreviewEnabled, previewEndpoint, previewRole } from '@/lib/dev-preview'
import { createMockProfitSharing } from '@/lib/mock-profit-sharing'
import { sharingForViewer } from '@/lib/profit-sharing'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Investasi',
  robots: { index: false, follow: false },
}

export default async function DevBagiHasilPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string | string[] }>
}) {
  if (!isDevPreviewEnabled()) notFound()
  const role = previewRole((await searchParams).as)

  return (
    <ViewerProvider role={role}>
      <SharingView
        initial={sharingForViewer(createMockProfitSharing(), role)}
        initialError={null}
        endpoint={previewEndpoint('investasi', role)}
        preview
      />
    </ViewerProvider>
  )
}
