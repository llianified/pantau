import type { Buyers } from '@/lib/buyer-types'
import { cohortWeeks, topShareOf } from '@/lib/buyers'

// Roughly the shape Ping's own cohorts have: a third come back the week after, a few percent are still buying two months on.
const RETURN_SHAPE = [1, 0.36, 0.19, 0.14, 0.09, 0.08, 0.06, 0.05]

export function createMockBuyers(now = new Date()): Buyers {
  const weeks = cohortWeeks(now)
  const cohorts = weeks.map((week, i) => {
    const size = Math.round(250 + 70 * Math.abs(Math.sin(i * 1.7)))
    const elapsed = weeks.length - i
    const buyers = RETURN_SHAPE.slice(0, elapsed).map((share, offset) => {
      const noise = 0.9 + 0.2 * Math.abs(Math.sin(i * 2.3 + offset))
      // The current week is still filling up.
      const partial = offset === elapsed - 1 && offset > 0 ? 0.55 : 1
      return Math.round(size * (offset === 0 ? 1 : share * noise * partial))
    })
    return { week, buyers }
  })

  const pulse = {
    active: 712,
    prevActive: 684,
    newBuyers: 268,
    lost: 421,
    lostMargin: 948_500,
    monthBuyers: 2_410,
    monthMargin: 11_120_000,
    topMargin: 5_080_000,
  }
  return {
    generatedAt: now.toISOString(),
    pulse,
    topShare: topShareOf(pulse),
    cohorts,
    errors: {},
  }
}
