'use client'

import { Swatch } from '@/components/dashboard/panel'
import { FadeScroller } from '@/components/fade-scroller'
import { RollingNumber } from '@/components/motion/rolling-number'
import { SEGMENTED } from '@/components/orders/rank-strip'
import type { WaCodeRow } from '@/lib/order-types'
import { cn } from '@/lib/utils'
import { WA_CODE_DIGITS } from '@/lib/wa-code'

const SHOWN = 5

function WaCodeCell({ row }: { row: WaCodeRow }) {
  const percent = Math.round((row.odd / row.codes) * 100)
  const flagged = row.odd > 0

  return (
    <li
      className={cn(
        'flex h-full w-40 shrink-0 snap-start flex-col justify-between gap-1 px-2.5 py-2 lg:w-auto',
        flagged && 'bg-warning/5',
      )}
    >
      <div className="flex items-center gap-2 text-xs">
        <Swatch source={row.source} className="size-2" />
        <span className="sr-only">{row.source}</span>
        <span className="min-w-0 flex-1 truncate font-bold lowercase">{row.provider}</span>
        <span className={cn('shrink-0 tabular-nums', flagged ? 'font-bold text-warning' : 'text-muted-foreground')}>
          {flagged && <span aria-hidden="true">{'! '}</span>}
          {percent}%<span className="sr-only"> dari kode whatsapp-nya</span>
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <span className={cn('font-sans truncate text-base font-bold tabular-nums sm:text-lg', flagged && 'text-warning')}>
          <RollingNumber value={row.odd} format="count" goodWhen="down" />
          <span className="sr-only"> kode kurang dari {WA_CODE_DIGITS} digit</span>
        </span>
        <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
          / {row.codes.toLocaleString('id-ID')} kode
        </span>
      </div>

      <div aria-hidden="true" className={cn('h-1.5 w-full shrink-0 text-muted-foreground/20', SEGMENTED)}>
        <div
          className={cn('h-full text-warning transition-[width] duration-700 ease-out motion-reduce:transition-none', SEGMENTED)}
          style={{ width: `${flagged ? Math.max(4, percent) : 0}%` }}
        />
      </div>
    </li>
  )
}

/** Today's WhatsApp codes per provider: how many were under 6 digits, out of all that came in. */
export function WaCodeStrip({ rows }: { rows: WaCodeRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="flex h-full items-center px-2.5 text-xs text-muted-foreground">
        <span aria-hidden="true">{'// '}</span>
        belum ada kode whatsapp masuk hari ini
      </p>
    )
  }

  return (
    <FadeScroller className="h-full snap-x snap-mandatory">
      <ol
        aria-label={`Kode WhatsApp hari ini yang kurang dari ${WA_CODE_DIGITS} digit, per provider`}
        className="flex h-full w-max divide-x divide-dashed divide-border lg:grid lg:w-full lg:grid-cols-5"
      >
        {rows.slice(0, SHOWN).map((row) => (
          <WaCodeCell key={`${row.source}:${row.provider}`} row={row} />
        ))}
      </ol>
    </FadeScroller>
  )
}
