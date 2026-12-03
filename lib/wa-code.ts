import type { FeedOrder, WaCodeRow } from '@/lib/order-types'

/**
 * WhatsApp always sends 6 digits, so a code of another length (mostly 4) is a cut or stray SMS: ping's own order page
 * warns its customers about the 4-digit ones. Other services legitimately send 4 or 5 digits, so only WhatsApp is checked.
 */
export const WA_CODE_DIGITS = 6

/** Matched on the name the way the SQL does (`ilike '%whatsapp%'`), since ping and nokosly use different service ids. */
export const isWhatsapp = (service: string) => service.toLowerCase().includes('whatsapp')

export function hasOddWaCode(order: Pick<FeedOrder, 'service' | 'codeDigits'>) {
  return order.codeDigits !== null && order.codeDigits !== WA_CODE_DIGITS && isWhatsapp(order.service)
}

/** Merges rows of the same project and provider, then puts the most odd codes first; ties go to the busier provider. */
export function rankWaCodes(rows: WaCodeRow[]): WaCodeRow[] {
  const merged = new Map<string, WaCodeRow>()
  for (const row of rows) {
    if (row.codes <= 0) continue
    const key = `${row.source}:${row.provider.trim().toLowerCase()}`
    const seen = merged.get(key)
    merged.set(key, seen ? { ...seen, codes: seen.codes + row.codes, odd: seen.odd + row.odd } : { ...row })
  }
  return [...merged.values()].sort(
    (a, b) => b.odd - a.odd || b.codes - a.codes || a.provider.localeCompare(b.provider),
  )
}
