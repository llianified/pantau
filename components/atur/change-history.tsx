'use client'

import { motion } from 'motion/react'
import { ChangePreview } from '@/components/atur/change-preview'
import { Panel, Swatch, Tag, type Tone } from '@/components/dashboard/panel'
import { LINE_VARIANTS } from '@/components/orders/touch'
import { diffSettings } from '@/lib/atur-calc'
import type { SettingChange, SettingChangeResult } from '@/lib/atur-types'
import { formatDateTime } from '@/lib/format'

const RESULT: Record<SettingChangeResult, { label: string; tone: Tone }> = {
  ok: { label: 'ok', tone: 'success' },
  gagal: { label: 'gagal', tone: 'danger' },
  pending: { label: 'menunggu', tone: 'warning' },
}

export function ChangeHistory({ changes, labels }: { changes: SettingChange[]; labels: Map<string, string> }) {
  return (
    <Panel
      id="atur-history-title"
      title="Riwayat perubahan"
      action={<Tag tone="muted">{`${changes.length} perubahan`}</Tag>}
      className="min-h-64 flex-1 lg:min-h-0"
      bodyClassName="overflow-y-auto"
      scroller
    >
      {changes.length === 0 ? (
        <p className="text-xs text-muted-foreground text-pretty"># belum ada perubahan dari pantau.</p>
      ) : (
        <ul className="flex flex-col">
          {changes.map((change) => {
            const diff = diffSettings(change.before, change.after)
            return (
              <motion.li
                key={change.id}
                variants={LINE_VARIANTS}
                className="flex flex-col gap-1.5 border-b border-dashed border-border py-2.5 last:border-b-0"
              >
                <div className="flex items-center gap-2 text-xs @md:text-sm">
                  <Swatch source={change.app} />
                  <span className="min-w-0 flex-1 truncate">{labels.get(`${change.app}:${change.group}`) ?? change.group}</span>
                  <Tag tone={RESULT[change.result].tone}>{RESULT[change.result].label}</Tag>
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
        </ul>
      )}
    </Panel>
  )
}
