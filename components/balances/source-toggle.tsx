'use client'

import { SourceSegment } from '@/components/touch/feed-filters'
import type { SourceFilter } from '@/lib/order-types'

export function SourceToggle({ value, onChange }: { value: SourceFilter; onChange: (source: SourceFilter) => void }) {
  return <SourceSegment value={value} onChange={onChange} className="sm:self-start" />
}
