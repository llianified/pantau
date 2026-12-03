'use client'

import { motion } from 'motion/react'
import { useState } from 'react'
import { Panel, Tag } from '@/components/dashboard/panel'
import { STATUS_LABEL, STATUS_TONE } from '@/components/kas/status'
import { LINE_VARIANTS } from '@/components/orders/touch'
import { type CashCheckRow, cashCheckRows } from '@/lib/cash-check-calc'
import type { CashChecks } from '@/lib/cash-check-types'
import { formatDateTime, formatIDR } from '@/lib/format'

const actionClass =
  'inline-flex h-6 items-center px-1 text-[11px] text-muted-foreground transition-colors hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none disabled:opacity-50'

function HistoryRow({
  row,
  onDelete,
}: {
  row: CashCheckRow
  onDelete: (id: number) => Promise<string | null>
}) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  async function remove() {
    setBusy(true)
    const error = await onDelete(row.id)
    setBusy(false)
    if (error) setConfirming(false)
  }

  return (
    <motion.li variants={LINE_VARIANTS} className="flex flex-col gap-1.5 border-b border-dashed border-border py-2.5 last:border-b-0">
      <div className="flex items-center gap-2 text-xs @md:text-sm">
        <span className="shrink-0 tabular-nums">{formatDateTime(row.checkedAt)}</span>
        <Tag tone={STATUS_TONE[row.status]}>{STATUS_LABEL[row.status]}</Tag>
        <span aria-hidden="true" className="min-w-4 flex-1 translate-y-[-0.25em] border-b border-dotted border-border" />
        <span className="shrink-0 font-bold tabular-nums">{formatIDR(row.difference, { sign: true })}</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground tabular-nums @md:text-xs">
        <span>{`rekening ${formatIDR(row.actual)} / perkiraan ${formatIDR(row.expected)}`}</span>
        {row.shift !== null && <span>{`bergeser ${formatIDR(row.shift, { sign: true })} sejak cek sebelumnya`}</span>}
      </div>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[11px] text-muted-foreground text-pretty @md:text-xs">{row.note ? `# ${row.note}` : ''}</p>
        {confirming ? (
          <span className="flex shrink-0 items-center gap-1">
            <button type="button" className={actionClass} disabled={busy} onClick={remove}>
              {busy ? '[menghapus…]' : '[ya, hapus]'}
            </button>
            <button type="button" className={actionClass} disabled={busy} onClick={() => setConfirming(false)}>
              [batal]
            </button>
          </span>
        ) : (
          <button
            type="button"
            className={actionClass}
            onClick={() => setConfirming(true)}
            aria-label={`hapus cek ${formatDateTime(row.checkedAt)}`}
          >
            [hapus]
          </button>
        )}
      </div>
    </motion.li>
  )
}

export function CheckHistory({
  data,
  onDelete,
}: {
  data: CashChecks
  onDelete: (id: number) => Promise<string | null>
}) {
  const [error, setError] = useState<string | null>(null)
  const rows = cashCheckRows(data.checks, data.tolerance)

  async function handleDelete(id: number) {
    const message = await onDelete(id)
    setError(message)
    return message
  }

  return (
    <Panel
      id="kas-history-title"
      title="Riwayat pencocokan"
      action={<Tag tone="muted">{`${rows.length} cek`}</Tag>}
      className="h-full"
      bodyClassName="overflow-y-auto"
      scroller
    >
      {error && (
        <p role="alert" className="flex items-start gap-2 text-xs">
          <span className="shrink-0 bg-danger px-1.5 font-bold text-background">err</span>
          <span className="text-pretty">{error}</span>
        </p>
      )}
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground text-pretty">
          # belum ada cek. simpan saldo rekening pertama untuk mulai melacak selisihnya.
        </p>
      ) : (
        <ul className="flex flex-col">
          {rows.map((row) => (
            <HistoryRow key={row.id} row={row} onDelete={handleDelete} />
          ))}
        </ul>
      )}
    </Panel>
  )
}
