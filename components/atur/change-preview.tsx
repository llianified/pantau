import { formatLeaf, type LeafChange } from '@/lib/atur-calc'
import { cn } from '@/lib/utils'

/** `lama → baru` per changed field; `limit` folds the rest into one line (the history list). */
export function ChangePreview({ changes, limit, className }: { changes: LeafChange[]; limit?: number; className?: string }) {
  if (changes.length === 0) return null
  const shown = limit ? changes.slice(0, limit) : changes
  const hidden = changes.length - shown.length

  return (
    <div className={cn('flex flex-col gap-1 border border-dashed border-border p-2', className)}>
      {limit === undefined && <p className="text-[11px] text-muted-foreground"># pratinjau, belum dikirim.</p>}
      <ul className="flex flex-col gap-0.5">
        {shown.map((change) => (
          <li key={change.key} className="flex items-baseline gap-2 text-xs">
            <span className="min-w-0 truncate text-muted-foreground" title={change.key}>
              {change.key}
            </span>
            <span aria-hidden="true" className="min-w-3 flex-1 translate-y-[-0.25em] border-b border-dotted border-border" />
            <span className="shrink-0 tabular-nums">
              <span className="text-muted-foreground">{formatLeaf(change.before)}</span>
              <span aria-hidden="true">{' → '}</span>
              <span className="sr-only"> jadi </span>
              <span className="font-bold">{formatLeaf(change.after)}</span>
            </span>
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="text-[11px] text-muted-foreground">{`+ ${hidden} perubahan lain`}</p>}
    </div>
  )
}
