import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Dashboard } from '@/components/dashboard/dashboard'
import { parseHubTab } from '@/components/dashboard/hub-pages'
import { DEV_PREVIEW_API_PREFIX, isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockStats } from '@/lib/mock-stats'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev preview — Pantau Hub',
  robots: { index: false, follow: false },
}

export default async function DevPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>
}) {
  if (!isDevPreviewEnabled()) notFound()
  const initialTab = parseHubTab((await searchParams).tab)

  return (
    <Dashboard
      initial={createMockStats()}
      initialError={null}
      endpoint={`${DEV_PREVIEW_API_PREFIX}stats`}
      preview
      initialTab={initialTab}
    />
  )
}
