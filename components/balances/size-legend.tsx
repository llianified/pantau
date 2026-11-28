import { SIZE_BUCKETS, type SizeId } from '@/lib/balance-types'
import { cn } from '@/lib/utils'

/** Bigger balances are solid, small ones (< 5rb) are hatched in warning so they stand out. */
export const SIZE_FILL: Record<SizeId, string> = {
  jumbo: 'bg-foreground',
  besar: 'bg-foreground/70',
  sedang: 'bg-foreground/40',
  kecil: 'hatch text-warning',
  receh: 'hatch text-warning/50',
}

/** Largest first, so the small-balance segments trail at the end of each bar. */
export const SIZES_DESC = [...SIZE_BUCKETS].reverse()

export function SizeLegend({ className }: { className?: string }) {
  return (
    <ul aria-label="Ukuran saldo" className={cn('flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground', className)}>
      {SIZES_DESC.map((size) => (
        <li key={size.id} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={cn('inline-block size-2.5 shrink-0', SIZE_FILL[size.id])} />
          {size.label}
        </li>
      ))}
    </ul>
  )
}
