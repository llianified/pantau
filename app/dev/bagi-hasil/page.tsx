import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { SharingView } from '@/components/sharing/sharing-view'
import { DEV_PREVIEW_API_PREFIX, isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockProfitSharing } from '@/lib/mock-profit-sharing'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Bagi Hasil',
  robots: { index: false, follow: false },
}

export default function DevBagiHasilPage() {
  if (!isDevPreviewEnabled()) notFound()

  return (
    <SharingView
      initial={createMockProfitSharing()}
      initialError={null}
      endpoint={`${DEV_PREVIEW_API_PREFIX}bagi-hasil`}
      preview
    />
  )
}
