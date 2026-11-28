import type { Tone } from '@/components/dashboard/panel'
import type { OrderStatus } from '@/lib/order-types'
import type { TopupStatus } from '@/lib/topup-types'

export const ORDER_STATUS_TONE: Record<OrderStatus, Tone> = {
  aktif: 'info',
  kode: 'highlight',
  selesai: 'success',
  batal: 'muted',
  gagal: 'danger',
}

export const TOPUP_STATUS_TONE: Record<TopupStatus, Tone> = {
  menunggu: 'warning',
  lunas: 'success',
  batal: 'muted',
  gagal: 'danger',
}

export const ISSUE_TONE: Tone = 'alert'
