import type { FeedOrder } from '@/lib/order-types'

export type StepState = 'done' | 'current' | 'pending' | 'skipped' | 'ended' | 'failed'

export type TimelineStep = {
  key: 'dibuat' | 'menunggu' | 'kode' | 'akhir'
  label: string
  at: string | null
  state: StepState
}

/** How the order ended, in the customer's words. */
export function statusLabel(order: Pick<FeedOrder, 'status' | 'rawStatus'>) {
  switch (order.status) {
    case 'aktif':
      return 'menunggu kode'
    case 'kode':
      return 'kode diterima'
    case 'selesai':
      return 'selesai'
    case 'gagal':
      return 'gagal di provider'
    case 'batal':
      return order.rawStatus === 'expired' ? 'kedaluwarsa' : 'dibatalkan'
  }
}

/** The four beats every order goes through: created, waiting for an SMS, code in, and its final status. */
export function orderTimeline(order: FeedOrder): TimelineStep[] {
  const { status } = order
  const running = status === 'aktif' || status === 'kode'
  const gotCode = order.codeAt !== null || status === 'kode' || status === 'selesai'

  const end: StepState =
    status === 'selesai' ? 'done' : status === 'gagal' ? 'failed' : status === 'batal' ? 'ended' : status === 'kode' ? 'current' : 'pending'

  return [
    { key: 'dibuat', label: 'order dibuat', at: order.createdAt, state: 'done' },
    { key: 'menunggu', label: 'menunggu sms', at: null, state: status === 'aktif' ? 'current' : 'done' },
    {
      key: 'kode',
      label: 'kode masuk',
      at: order.codeAt,
      state: gotCode ? 'done' : running ? 'pending' : 'skipped',
    },
    { key: 'akhir', label: running ? 'selesai' : statusLabel(order), at: order.closedAt, state: end },
  ]
}

/** Index of the last step the order has reached, for drawing the progress rail. */
export function timelineReach(steps: Pick<TimelineStep, 'state'>[]) {
  let reach = 0
  steps.forEach((step, index) => {
    if (step.state !== 'pending' && step.state !== 'skipped') reach = index
  })
  return reach
}

/** What the manager kept after a refund; null until the order is completed with a known cost. */
export function netMargin(order: Pick<FeedOrder, 'margin' | 'refunded'>) {
  if (order.margin === null) return null
  return order.margin - order.refunded
}

/** Compact clock for elapsed or remaining time: 04:09 under an hour, 1j 05m beyond. */
export function formatClock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  if (hours > 0) return `${hours}j ${String(minutes).padStart(2, '0')}m`
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function msBetween(from: string | null, to: string | null) {
  if (!from || !to) return null
  return Date.parse(to) - Date.parse(from)
}
