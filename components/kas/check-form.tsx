'use client'

import { useActionState, useState } from 'react'
import type { CashCheckFormState } from '@/app/kas/actions'
import { Panel, Row, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { STATUS_LABEL, STATUS_TONE } from '@/components/kas/status'
import { cashStatus, MAX_NOTE_LENGTH, parseRupiahInput } from '@/lib/cash-check-calc'
import type { CashChecks } from '@/lib/cash-check-types'
import { formatIDR } from '@/lib/format'

const initialState: CashCheckFormState = { error: null, savedId: null }
const CHECK_EVERY_DAYS = 7

function daysBetween(fromIso: string, toIso: string) {
  return Math.max(0, Math.floor((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 86_400_000))
}

function LastCheckTag({ data }: { data: CashChecks }) {
  const last = data.checks[0]
  if (!last) return <Tag tone="warning">belum pernah dicek</Tag>
  const days = daysBetween(last.checkedAt, data.generatedAt)
  const label = days === 0 ? 'dicek hari ini' : `dicek ${days} hari lalu`
  return <Tag tone={days >= CHECK_EVERY_DAYS ? 'warning' : 'muted'}>{label}</Tag>
}

const fieldClass =
  'flex items-center gap-2 border-b border-foreground pb-1.5 text-sm focus-within:border-b-2 focus-within:pb-[5px]'

export function CheckForm({
  data,
  save,
}: {
  data: CashChecks
  save: (prev: CashCheckFormState, formData: FormData) => Promise<CashCheckFormState>
}) {
  const [actual, setActual] = useState('')
  const [note, setNote] = useState('')
  const [state, formAction, pending] = useActionState(async (prev: CashCheckFormState, formData: FormData) => {
    const result = await save(prev, formData)
    if (!result.error) {
      setActual('')
      setNote('')
    }
    return result
  }, initialState)

  const parsed = parseRupiahInput(actual)
  const difference = parsed === null ? null : parsed - data.expected
  const status = difference === null ? null : cashStatus(difference, data.tolerance)
  const invalid = actual.trim() !== '' && parsed === null

  return (
    <Panel id="kas-check-title" title="Cocokkan kas" action={<LastCheckTag data={data} />} className="flex-1">
      <form action={formAction} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <div className={fieldClass}>
            <label htmlFor="kas-actual" className="shrink-0 text-muted-foreground">
              saldo rekening:
            </label>
            <span aria-hidden="true" className="text-muted-foreground">
              rp
            </span>
            <input
              id="kas-actual"
              name="actual"
              inputMode="numeric"
              autoComplete="off"
              required
              placeholder="11.250.000"
              value={actual}
              onChange={(event) => setActual(event.target.value)}
              aria-invalid={invalid || undefined}
              aria-describedby="kas-actual-hint"
              className="h-8 min-w-0 flex-1 bg-transparent text-base tabular-nums caret-foreground outline-none placeholder:text-muted-foreground/50"
            />
          </div>
          <p id="kas-actual-hint" className="text-[11px] text-muted-foreground">
            {invalid ? '# angka saja, titik sebagai pemisah ribuan.' : '# saldo yang tertera di aplikasi bank sekarang.'}
          </p>
        </div>

        <div className={fieldClass}>
          <label htmlFor="kas-note" className="shrink-0 text-muted-foreground">
            catatan:
          </label>
          <input
            id="kas-note"
            name="note"
            autoComplete="off"
            maxLength={MAX_NOTE_LENGTH}
            placeholder="opsional"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="h-8 min-w-0 flex-1 bg-transparent text-base caret-foreground outline-none placeholder:text-muted-foreground/50"
          />
        </div>

        <div className="flex flex-col">
          <Row label="saldo rekening" value={parsed === null ? '—' : formatIDR(parsed)} />
          <Row label="− perkiraan kas" value={<AnimatedNumber value={data.expected} />} />
          <Row
            total
            label={
              <span className="flex items-center gap-2">
                = selisih
                {status && <Tag tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Tag>}
              </span>
            }
            value={difference === null ? '—' : <AnimatedNumber value={difference} format="idr-signed" />}
          />
        </div>

        {state.error && (
          <p role="alert" className="flex items-start gap-2 text-sm">
            <span className="shrink-0 bg-danger px-1.5 text-xs font-bold text-background">err</span>
            <span className="text-pretty">{state.error}</span>
          </p>
        )}
        {!state.error && state.savedId !== null && (
          <p role="status" className="text-xs text-muted-foreground">
            <span aria-hidden="true">{'> '}</span>cek tersimpan di riwayat.
          </p>
        )}

        <button
          type="submit"
          disabled={pending || parsed === null}
          className="h-10 bg-foreground text-sm font-bold text-background transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-50"
        >
          {pending ? '[ menyimpan… ]' : '[ simpan cek ]'}
        </button>
      </form>

      <p className="mt-auto text-[11px] leading-snug text-muted-foreground text-pretty">
        {`# perkiraan dihitung dari cek sebelumnya dan diulang saat disimpan; cek terbaru jadi patokan sisa defisit di posisi. kurang berarti ada pengeluaran di luar gaji; lebih berarti gaji belum ditarik penuh, tarik dulu agar tidak ikut melunasi defisit. cocok bila selisih dalam ± ${formatIDR(data.tolerance)}.`}
      </p>
    </Panel>
  )
}
