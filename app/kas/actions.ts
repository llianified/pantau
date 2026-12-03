'use server'

import { cookies } from 'next/headers'
import { cleanNote, parseRupiahInput } from '@/lib/cash-check-calc'
import { insertCashCheck, removeCashCheck } from '@/lib/cash-check-store'
import { getPayoff } from '@/lib/payoff'
import { readSessionRole, SESSION_COOKIE } from '@/lib/session'

export type CashCheckFormState = { error: string | null; savedId: number | null }

async function isOwner() {
  return (await readSessionRole((await cookies()).get(SESSION_COOKIE)?.value)) === 'owner'
}

export async function addCashCheck(_prev: CashCheckFormState, formData: FormData): Promise<CashCheckFormState> {
  if (!(await isOwner())) return { error: 'Hanya pengelola yang bisa mencocokkan kas.', savedId: null }

  const actual = parseRupiahInput(String(formData.get('actual') ?? ''))
  if (actual === null) return { error: 'Isi saldo rekening dalam rupiah, misal 11.250.000.', savedId: null }
  const note = cleanNote(String(formData.get('note') ?? ''))

  try {
    const payoff = await getPayoff()
    const saved = await insertCashCheck(actual, note, payoff.cash)
    return { error: null, savedId: saved.id }
  } catch (error) {
    console.error('[kas] save failed:', error)
    return { error: error instanceof Error ? error.message : 'Gagal menyimpan', savedId: null }
  }
}

export async function deleteCashCheck(id: number): Promise<{ error: string | null }> {
  if (!(await isOwner())) return { error: 'Hanya pengelola yang bisa menghapus cek.' }
  if (!Number.isSafeInteger(id) || id <= 0) return { error: 'Cek tidak dikenal.' }

  try {
    return (await removeCashCheck(id)) ? { error: null } : { error: 'Cek sudah tidak ada.' }
  } catch (error) {
    console.error('[kas] delete failed:', error)
    return { error: error instanceof Error ? error.message : 'Gagal menghapus' }
  }
}
