import type { Tone } from '@/components/dashboard/panel'
import type { CashCheckStatus } from '@/lib/cash-check-types'

export const STATUS_TONE: Record<CashCheckStatus, Tone> = {
  cocok: 'success',
  kurang: 'danger',
  lebih: 'warning',
}

export const STATUS_LABEL: Record<CashCheckStatus, string> = {
  cocok: 'cocok',
  kurang: 'kurang',
  lebih: 'lebih',
}
