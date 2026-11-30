import { addDays } from '@/lib/format'
import type { ProfitSharing } from '@/lib/profit-sharing-types'

const WEEKLY_PROFIT = [412_300, 588_900, -96_400, 731_250, 655_800]
const RUNNING_PROFIT = 284_600
const SPLIT = [
  { id: 'owner', name: 'Saya', sharePercent: 60, paid: 900_000 },
  { id: 'partner-1', name: 'Teman', sharePercent: 40, paid: 500_000 },
]

function mondayOf(now: Date) {
  const local = new Date(now.getTime() + 7 * 3_600_000)
  const day = local.toISOString().slice(0, 10)
  return addDays(day, -((local.getUTCDay() + 6) % 7))
}

export function createMockProfitSharing(now = new Date()): ProfitSharing {
  const currentWeek = mondayOf(now)
  const firstWeek = addDays(currentWeek, -7 * WEEKLY_PROFIT.length)
  let cumulative = 0
  const weeks = WEEKLY_PROFIT.map((profit, index) => {
    cumulative += profit
    return { week: addDays(firstWeek, index * 7), current: false, profit, cumulative }
  })
  weeks.push({ week: currentWeek, current: true, profit: RUNNING_PROFIT, cumulative })

  const shared = Math.max(cumulative, 0)
  const partners = SPLIT.map((partner) => {
    const share = Math.floor((shared * partner.sharePercent) / 100)
    return {
      ...partner,
      share,
      unpaid: share - partner.paid,
      thisWeek: Math.floor((RUNNING_PROFIT * partner.sharePercent) / 100),
    }
  })
  const paid = SPLIT.reduce((sum, partner) => sum + partner.paid, 0)
  const sharedTotal = partners.reduce((sum, partner) => sum + partner.share, 0)

  return {
    generatedAt: now.toISOString(),
    enabled: true,
    startDate: firstWeek,
    notes: [
      'Yang dibagi adalah profit bersih per minggu penuh WIB, mulai minggu yang memuat tanggal mulai.',
      'Rugi satu minggu mengurangi untung minggu lain sebelum dibagi. Minggu berjalan hanya estimasi.',
      'Hanya pencatatan: transfer tetap manual, lalu dicatat di kolom Sudah dibayar.',
    ],
    completedWeeks: WEEKLY_PROFIT.length,
    totals: { profit: cumulative, shared: sharedTotal, paid, unpaid: sharedTotal - paid, thisWeek: RUNNING_PROFIT },
    partners,
    weeks,
  }
}
