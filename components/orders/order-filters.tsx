'use client'

import type { Tone } from '@/components/dashboard/panel'
import { SourceSegment, StatusChips } from '@/components/touch/feed-filters'
import {
  type FeedQuery,
  ORDER_STATUS_LABEL,
  type OrderFeed,
  STATUS_FILTERS,
  type StatusFilter,
} from '@/lib/order-types'
import { ISSUE_TONE, ORDER_STATUS_TONE } from '@/lib/status-tones'

const filterTone: Partial<Record<StatusFilter, Tone>> = {
  aktif: ORDER_STATUS_TONE.aktif,
  kode: ORDER_STATUS_TONE.kode,
  selesai: ORDER_STATUS_TONE.selesai,
  batal: ORDER_STATUS_TONE.batal,
  gagal: ORDER_STATUS_TONE.gagal,
  masalah: ISSUE_TONE,
}

function count(summary: OrderFeed['summary'], key: 'active' | 'issues') {
  return (summary.ping?.[key] ?? 0) + (summary.nokosly?.[key] ?? 0)
}

export function OrderFilters({
  query,
  onChange,
  summary,
}: {
  query: FeedQuery
  onChange: (query: FeedQuery) => void
  summary: OrderFeed['summary']
}) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2">
      <StatusChips
        options={STATUS_FILTERS}
        value={query.status}
        onChange={(status) => onChange({ ...query, status })}
        tones={filterTone}
        badges={{ aktif: count(summary, 'active'), masalah: count(summary, 'issues') }}
        alertKey="masalah"
        labels={ORDER_STATUS_LABEL}
      />
      <SourceSegment compact value={query.source} onChange={(source) => onChange({ ...query, source })} />
    </div>
  )
}
