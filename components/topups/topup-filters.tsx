'use client'

import type { Tone } from '@/components/dashboard/panel'
import { SourceSegment, StatusChips } from '@/components/touch/feed-filters'
import { ISSUE_TONE, TOPUP_STATUS_TONE } from '@/lib/status-tones'
import { TOPUP_STATUS_FILTERS, type TopupFeed, type TopupQuery, type TopupStatusFilter } from '@/lib/topup-types'

const filterTone: Partial<Record<TopupStatusFilter, Tone>> = {
  menunggu: TOPUP_STATUS_TONE.menunggu,
  lunas: TOPUP_STATUS_TONE.lunas,
  batal: TOPUP_STATUS_TONE.batal,
  gagal: TOPUP_STATUS_TONE.gagal,
  masalah: ISSUE_TONE,
}

function count(summary: TopupFeed['summary'], key: 'pending' | 'issues') {
  return (summary.ping?.[key] ?? 0) + (summary.nokosly?.[key] ?? 0)
}

export function TopupFilters({
  query,
  onChange,
  summary,
}: {
  query: TopupQuery
  onChange: (query: TopupQuery) => void
  summary: TopupFeed['summary']
}) {
  return (
    <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <StatusChips
        options={TOPUP_STATUS_FILTERS}
        value={query.status}
        onChange={(status) => onChange({ ...query, status })}
        tones={filterTone}
        badges={{ menunggu: count(summary, 'pending'), masalah: count(summary, 'issues') }}
        alertKey="masalah"
      />
      <SourceSegment value={query.source} onChange={(source) => onChange({ ...query, source })} />
    </div>
  )
}
