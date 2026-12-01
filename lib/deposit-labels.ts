import type { SharingPartner } from '@/lib/profit-sharing-types'

/** Ping records a rolled-over payout as a new deposit under the same name; number them so each one-time deposit stays apart. */
export function depositLabels(partners: Pick<SharingPartner, 'name'>[]) {
  const totals = new Map<string, number>()
  for (const partner of partners) totals.set(partner.name, (totals.get(partner.name) ?? 0) + 1)
  const seen = new Map<string, number>()
  return partners.map((partner) => {
    const index = (seen.get(partner.name) ?? 0) + 1
    seen.set(partner.name, index)
    return (totals.get(partner.name) ?? 0) > 1 ? `${partner.name} · deposit ${index}` : partner.name
  })
}
