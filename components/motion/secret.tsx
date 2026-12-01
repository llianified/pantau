import type { NumberFormat } from '@/components/motion/animated-number'
import { cn } from '@/lib/utils'

const MASKS: Record<NumberFormat, string> = {
  idr: 'Rp•••',
  'idr-signed': 'Rp•••',
  usd: '$•••',
  percent: '•••%',
  count: '•••',
}

/** The text that stands in for a hidden number, for places that build a string. */
export function secretText(format: NumberFormat = 'idr') {
  return MASKS[format]
}

/**
 * Stands in for a number only the owner sees. The server never sends the real value to a partner, so this only keeps
 * the partner's page laid out like the owner's.
 */
export function Secret({
  format = 'idr',
  text,
  className,
}: {
  format?: NumberFormat
  /** Overrides the mask, e.g. "± ••• hari". */
  text?: string
  className?: string
}) {
  // A dimmed colour, not `opacity`: inside the feed rows' stacking contexts an opacity layer can paint as nothing.
  return (
    <span className={cn('text-current/60', className)}>
      <span aria-hidden="true">{text ?? MASKS[format]}</span>
      <span className="sr-only">disembunyikan</span>
    </span>
  )
}
