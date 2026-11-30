'use client'

import { useId, useState } from 'react'
import { Row } from '@/components/dashboard/panel'
import { formatIDR, formatUSD } from '@/lib/format'
import type { SharingPartner } from '@/lib/profit-sharing-types'

const pct = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const grouped = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
const MAX_DIGITS = 11

function CapitalHint({ capitalUsd, usdValue, gap, fxRate, provider }: {
  capitalUsd: number | null
  usdValue: number | null
  gap: number
  fxRate: number
  provider: string
}) {
  if (capitalUsd === null || usdValue === null) {
    return <># Isi dengan rupiah saat setor modal.</>
  }
  return (
    <>
      {`# ${formatUSD(capitalUsd)} × kurs ${formatIDR(fxRate)} ≈ ${formatIDR(usdValue)}. Isi dengan rupiah saat setor modal.`}
      {gap > 0 &&
        ` Selisih ${formatIDR(gap)} adalah sisa USDT yang tidak masuk ${provider} + biaya kirim, jadi ikut kembali.`}
      {gap < 0 && ` Selisih ${formatIDR(-gap)} di bawah nilai ${formatUSD(capitalUsd)} pada kurs sekarang.`}
    </>
  )
}

export function CashoutSimulation({ partner, fxRate, provider }: { partner: SharingPartner; fxRate: number; provider: string }) {
  const id = useId()
  const usdValue = partner.capitalUsd === null ? null : Math.round(partner.capitalUsd * fxRate)
  const [capitalDigits, setCapitalDigits] = useState(usdValue === null ? '' : String(usdValue))
  const [withRunning, setWithRunning] = useState(true)

  const capital = Number(capitalDigits || 0)
  const profit = withRunning ? partner.unpaid : partner.unpaid - partner.thisWeek
  const total = capital + profit
  const gap = usdValue === null || capitalDigits === '' ? 0 : capital - usdValue

  return (
    <details className="group border-t border-dashed border-border pt-2">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-1 text-xs font-bold outline-offset-2 @md:text-sm [&::-webkit-details-marker]:hidden">
        <span>
          <span aria-hidden="true" className="mr-1.5 inline-block transition-transform group-open:rotate-90">
            {'>'}
          </span>
          simulasi tarik semua
        </span>
        <span className="font-normal text-muted-foreground">modal + profit</span>
      </summary>

      <div className="mt-2 flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 border-b border-foreground pb-1.5 text-sm focus-within:border-b-2 focus-within:pb-[5px]">
            <label htmlFor={`${id}-capital`} className="shrink-0 text-xs text-muted-foreground @md:text-sm">
              modal awal:
            </label>
            <span aria-hidden="true" className="text-muted-foreground">
              Rp
            </span>
            <input
              id={`${id}-capital`}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={capitalDigits ? grouped.format(Number(capitalDigits)) : ''}
              onChange={(event) => setCapitalDigits(event.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, MAX_DIGITS))}
              aria-describedby={`${id}-capital-hint`}
              placeholder="0"
              className="h-8 min-w-0 flex-1 bg-transparent text-base font-bold tabular-nums caret-foreground outline-none"
            />
          </div>
          <p id={`${id}-capital-hint`} className="text-[11px] text-muted-foreground text-pretty @md:text-xs">
            <CapitalHint capitalUsd={partner.capitalUsd} usdValue={usdValue} gap={gap} fxRate={fxRate} provider={provider} />
          </p>
        </div>

        {partner.thisWeek !== 0 && (
          <label className="flex cursor-pointer items-start gap-2 text-xs @md:text-sm">
            <input
              type="checkbox"
              checked={withRunning}
              onChange={(event) => setWithRunning(event.target.checked)}
              className="mt-0.5 size-3.5 shrink-0 accent-foreground"
            />
            <span className="text-pretty">
              ikut minggu berjalan{' '}
              <span className="text-muted-foreground">({formatIDR(partner.thisWeek)}, masih bisa berubah sampai Senin)</span>
            </span>
          </label>
        )}

        <div aria-live="polite">
          <Row label="modal kembali" value={formatIDR(capital)} />
          <Row
            label={profit < 0 ? '− lebih ditransfer' : '+ profit belum ditransfer'}
            value={formatIDR(Math.abs(profit))}
          />
          <Row total label="= total diterima" value={formatIDR(total)} />
        </div>

        <ul className="flex flex-col gap-1 text-[11px] text-muted-foreground @md:text-xs">
          <li className="text-pretty">
            {`# Setelah ditarik, porsi ${pct.format(partner.sharePercent)}% selesai dan profit berikutnya tidak dibagi lagi.`}
          </li>
          <li className="text-pretty"># Simulasi saja, tidak mengubah data apa pun.</li>
        </ul>
      </div>
    </details>
  )
}
