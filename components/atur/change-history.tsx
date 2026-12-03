'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useMemo } from 'react'
import { ChangePreview } from '@/components/atur/change-preview'
import { Flip } from '@/components/atur/motion-bits'
import { Panel, Swatch, Tag, type Tone } from '@/components/dashboard/panel'
import { LINE_VARIANTS, SYNC } from '@/components/orders/touch'
import { ArrivalGlow, feedKey, useArrivals } from '@/components/touch/row-parts'
import { diffSettings } from '@/lib/atur-calc'
import type { SettingChange, SettingChangeResult } from '@/lib/atur-types'
import { formatDateTime } from '@/lib/format'

const RESULT: Record<SettingChangeResult, { label: string; tone: Tone }> = {
  ok: { label: 'ok', tone: 'success' },
  gagal: { label: 'gagal', tone: 'danger' },
  pending: { label: 'menunggu', tone: 'warning' },
}

export function ChangeHistory({ changes, labels }: { changes: SettingChange[]; labels: Map<string, string> }) {
  const keyed = useMemo(() => changes.map((change) => ({ source: change.app, id: String(change.id) })), [changes])
  const arrivals = useArrivals(keyed)

  return (
    <Panel
      id="atur-history-title"
      title="Riwayat perubahan"
      action={
        <Tag tone="muted">
          <Flip k={changes.length} className="tabular-nums">
            {changes.length}
          </Flip>
          {' perubahan'}
        </Tag>
      }
      className="min-h-64 flex-1 lg:min-h-0"
      bodyClassName="overflow-y-auto"
      scroller
    >
      {changes.length === 0 ? (
        <p className="text-xs text-muted-foreground text-pretty"># belum ada perubahan dari pantau.</p>
      ) : (
        <ul className="flex flex-col">
          <AnimatePresence initial={false}>
            {changes.map((change) => {
              const diff = diffSettings(change.before, change.after)
              const arrived = arrivals.keys.has(feedKey({ source: change.app, id: String(change.id) }))
              return (
                <motion.li
                  key={change.id}
                  layout="position"
                  variants={LINE_VARIANTS}
                  exit={{ opacity: 0, transition: SYNC }}
                  transition={{ layout: SYNC }}
                  className="relative isolate -mx-2 flex flex-col gap-1.5 border-b border-dashed border-border px-2 py-2.5 last:border-b-0"
                >
                  {arrived && <ArrivalGlow key={arrivals.batch} />}
                  <div className="flex items-center gap-2 text-xs @md:text-sm">
                    <Swatch source={change.app} />
                    <span className="min-w-0 flex-1 truncate">{labels.get(`${change.app}:${change.group}`) ?? change.group}</span>
                    <Flip k={change.result}>
                      <Tag tone={RESULT[change.result].tone} pulse={change.result === 'pending'}>
                        {RESULT[change.result].label}
                      </Tag>
                    </Flip>
                  </div>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {`${formatDateTime(change.changedAt)} · ${change.app}`}
                  </p>
                  {diff.length > 0 && <ChangePreview changes={diff} limit={3} />}
                  {change.reason && <p className="text-[11px] text-muted-foreground text-pretty">{`# ${change.reason}`}</p>}
                  {change.error && <p className="text-[11px] text-danger text-pretty">{`# ${change.error}`}</p>}
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}
    </Panel>
  )
}
