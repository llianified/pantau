'use client'

import { AnimatePresence, motion } from 'motion/react'
import { Flip, gapFold } from '@/components/atur/motion-bits'
import { SYNC } from '@/components/orders/touch'
import { formatLeaf, keyLabel, type LeafChange } from '@/lib/atur-calc'
import { cn } from '@/lib/utils'

/** `lama → baru` per changed field; `limit` folds the rest into one line (the history list). */
export function ChangePreview({
  changes,
  schema,
  limit,
  gap,
  className,
}: {
  changes: LeafChange[]
  /** The group's JSON Schema, for readable field names. */
  schema?: unknown
  limit?: number
  /** The parent column's gap in px, folded in with the preview so the form below never springs. */
  gap?: number
  className?: string
}) {
  const live = limit === undefined
  const shown = limit ? changes.slice(0, limit) : changes
  const hidden = changes.length - shown.length

  return (
    <AnimatePresence initial={false}>
      {changes.length > 0 && (
        <motion.div
          key="preview"
          className="overflow-hidden"
          {...gapFold(gap)}
          transition={SYNC}
        >
          <div
            className={cn(
              'flex flex-col gap-1 border border-dashed p-2',
              live ? 'border-warning/60 bg-warning/5' : 'border-border',
              className,
            )}
          >
            {live && (
              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span aria-hidden="true" className="size-1.5 animate-pulse bg-warning motion-reduce:animate-none" />
                <span>
                  {'# pratinjau '}
                  <Flip k={changes.length} className="font-bold text-foreground tabular-nums">
                    {changes.length}
                  </Flip>
                  {' perubahan, belum dikirim.'}
                </span>
              </p>
            )}
            <ul className="flex flex-col">
              <AnimatePresence initial={false}>
                {shown.map((change) => (
                  <motion.li
                    key={change.key}
                    className="overflow-hidden"
                    initial={{ height: 0, opacity: 0, x: -6 }}
                    animate={{ height: 'auto', opacity: 1, x: 0 }}
                    exit={{ height: 0, opacity: 0, x: 6 }}
                    transition={SYNC}
                  >
                    <div className="flex items-baseline gap-2 py-px text-xs">
                      <span className="min-w-0 truncate text-muted-foreground" title={change.key}>
                        {keyLabel(schema, change.key)}
                      </span>
                      <span aria-hidden="true" className="min-w-3 flex-1 translate-y-[-0.25em] border-b border-dotted border-border" />
                      <span className="flex shrink-0 items-baseline tabular-nums">
                        <span className="text-muted-foreground line-through decoration-muted-foreground/50">
                          {formatLeaf(change.before)}
                        </span>
                        <span aria-hidden="true" className="px-1">
                          →
                        </span>
                        <span className="sr-only"> jadi </span>
                        <Flip k={formatLeaf(change.after)} className="font-bold">
                          {formatLeaf(change.after)}
                        </Flip>
                      </span>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {hidden > 0 && <p className="text-[11px] text-muted-foreground">{`+ ${hidden} perubahan lain`}</p>}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
