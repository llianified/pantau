import type { SharingPartner } from '@/lib/profit-sharing-types'

const pct = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })

type Terms = Pick<SharingPartner, 'returnModel' | 'returnPercent'>

/** One deposit's terms: "35% modal" for a fixed commission, "30% margin" for margin sharing. */
export const rateText = (partner: Terms) => `${pct.format(partner.returnPercent)}% ${partner.returnModel === 'margin' ? 'margin' : 'modal'}`

/** One deposit's return line, the friend's profit: "untung 35%" (of the capital) or "untung 30% margin". */
export const returnText = (partner: Terms) =>
  `untung ${pct.format(partner.returnPercent)}%${partner.returnModel === 'margin' ? ' margin' : ''}`

/** What the friends' return is called across deposits: their shared terms when there is one, else the models involved. */
export function returnLabel(partners: Terms[]) {
  const terms = new Set(partners.map(returnText))
  if (terms.size === 1) return [...terms][0]
  return 'untung'
}
