import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PayoffView } from '@/components/payoff/payoff-view'
import { DEV_PREVIEW_API_PREFIX, isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockPayoff } from '@/lib/mock-payoff'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Gaji & Pelunasan',
  robots: { index: false, follow: false },
}

export default function DevGajiPage() {
  if (!isDevPreviewEnabled()) notFound()

  return (
    <PayoffView initial={createMockPayoff()} initialError={null} endpoint={`${DEV_PREVIEW_API_PREFIX}gaji`} preview />
  )
}
