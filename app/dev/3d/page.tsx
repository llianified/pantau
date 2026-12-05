import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { LabView } from '@/components/lab/lab-view'
import { isDevPreviewEnabled } from '@/lib/dev-preview'
import { createMockStats } from '@/lib/mock-stats'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dev lab — 3D',
  robots: { index: false, follow: false },
}

export default function DevLab3DPage() {
  if (!isDevPreviewEnabled()) notFound()
  return <LabView stats={createMockStats()} />
}
