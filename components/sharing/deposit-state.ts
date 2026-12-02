import type { Tone } from '@/components/dashboard/panel'
import type { SharingPartner } from '@/lib/profit-sharing-types'

/** Spent for good: a daily deposit still renewing opens again tomorrow, so it is never finished. */
export const isSpent = (partner: SharingPartner) =>
  partner.remainingUsd === 0 && partner.depositUsd > 0 && !partner.renewing

/** Used of the deposit, or of a daily deposit's current round. */
export const usedNow = (partner: SharingPartner) =>
  partner.renewDaily ? partner.depositUsd - partner.remainingUsd : partner.usedUsd

export type DepositState = 'over' | 'renewing' | 'waiting' | 'running' | 'done'

/** `waiting`: spent, the rest goes out with the weekly transfer. `done`: spent and paid in full. */
export function depositState(partner: SharingPartner): DepositState {
  if (partner.unpaid < 0) return 'over'
  if (partner.renewing) return 'renewing'
  if (isSpent(partner)) return partner.unpaid > 0 ? 'waiting' : 'done'
  return 'running'
}

export const STATE_META: Record<DepositState, { label: string; tone: Tone; bar: string; text: string }> = {
  running: { label: 'jalan', tone: 'neutral', bar: 'bg-foreground', text: 'text-foreground' },
  renewing: { label: 'harian', tone: 'info', bar: 'bg-info', text: 'text-info' },
  waiting: { label: 'selesai', tone: 'warning', bar: 'bg-warning', text: 'text-warning' },
  done: { label: 'tuntas', tone: 'success', bar: 'bg-success', text: 'text-success' },
  over: { label: 'lebih bayar', tone: 'highlight', bar: 'bg-highlight', text: 'text-highlight' },
}

/** How much of the deposit's bar is filled: finished ones are full, running ones show what is used. */
export function fillOf(partner: SharingPartner, state: DepositState) {
  if (state === 'done' || state === 'waiting') return 1
  return partner.depositUsd > 0 ? Math.min(usedNow(partner) / partner.depositUsd, 1) : 0
}

export type GroupDeposit = { partner: SharingPartner; number: number; state: DepositState }

/** One friend: Ping records each rollover or new plan as its own deposit, but it is still one person and one transfer. */
export type PartnerGroup = {
  key: string
  name: string
  deposits: GroupDeposit[]
  /** Net still to transfer across their deposits; negative when overpaid. */
  unpaid: number
  commission: number
  done: boolean
}

export function groupPartners(partners: SharingPartner[]): PartnerGroup[] {
  const groups = new Map<string, PartnerGroup>()
  for (const partner of partners) {
    const group = groups.get(partner.name) ?? {
      key: partner.name,
      name: partner.name,
      deposits: [],
      unpaid: 0,
      commission: 0,
      done: true,
    }
    const state = depositState(partner)
    group.deposits.push({ partner, number: group.deposits.length + 1, state })
    group.unpaid += partner.unpaid
    group.commission += partner.commission
    group.done &&= state === 'done'
    groups.set(partner.name, group)
  }
  // Friends with money still moving or owed come first; fully settled ones sink to the bottom as a record.
  return [...groups.values()].sort((a, b) => Number(a.done) - Number(b.done))
}

/** The deposit to show first: the one still moving, then one waiting for its transfer, else the latest. */
export function focusDeposit(group: PartnerGroup) {
  const rank: Record<DepositState, number> = { over: 0, renewing: 1, running: 1, waiting: 2, done: 3 }
  return [...group.deposits].sort((a, b) => rank[a.state] - rank[b.state] || b.number - a.number)[0]
}
