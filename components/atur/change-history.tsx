'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useId, useMemo, useRef, useState } from 'react'
import { ChangePreview } from '@/components/atur/change-preview'
import { GroupEditor } from '@/components/atur/group-editor'
import { Flip } from '@/components/atur/motion-bits'
import { Panel, Swatch, Tag, type Tone } from '@/components/dashboard/panel'
import { LINE_VARIANTS, SYNC } from '@/components/orders/touch'
import { ArrivalGlow, feedKey, useArrivals } from '@/components/touch/row-parts'
import { diffSettings, readOnlyFields, validateSave } from '@/lib/atur-calc'
import type { AppSettings, SaveSettingInput, SaveSettingResult, SettingChange, SettingChangeResult, SettingGroup, SettingsApp } from '@/lib/atur-types'
import { formatDateTime } from '@/lib/format'

const RESULT: Record<SettingChangeResult | 'lokal', { label: string; tone: Tone }> = {
  ok: { label: 'ok', tone: 'success' },
  gagal: { label: 'gagal', tone: 'danger' },
  pending: { label: 'menunggu', tone: 'warning' },
  lokal: { label: 'admin lokal', tone: 'alert' },
}

type Save = (input: SaveSettingInput) => Promise<SaveSettingResult>

function RestoreSetting({ app, group, before, onSave }: { app: SettingsApp; group: SettingGroup; before: unknown; onSave: Save }) {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const available = group.operation === 'edit' && !validateSave({ value: before, expected: group.value }, group)

  function close() {
    setOpen(false)
    button.current?.focus()
  }

  return (
    <>
      {(available || open) && (
        <button
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls={id}
          aria-label={`Pulihkan ${group.label}`}
          className="min-h-8 self-start border border-border px-2 text-xs hover:bg-secondary focus-visible:outline-2 focus-visible:outline-foreground"
          onClick={() => {
            setNotice('')
            setOpen(!open)
          }}
        >
          [ pulihkan ]
        </button>
      )}
      {open && (
        <div id={id} role="region" aria-label={`Draf pemulihan ${group.label}`} className="flex flex-col gap-2 border border-border bg-secondary/30 p-2">
          <p className="text-xs text-muted-foreground"># tinjau nilai lama dan bandingkan dengan nilai sekarang sebelum menyimpan.</p>
          <GroupEditor
            app={app}
            group={group}
            preset={{ value: before, reason: 'pulihkan nilai sebelum perubahan lokal' }}
            onSave={onSave}
            onCancel={close}
            onDone={(message) => {
              setNotice(message)
              close()
            }}
          />
        </div>
      )}
      {notice && <p role="status" className="text-xs text-success">{notice}</p>}
    </>
  )
}

export function ChangeHistory({ apps, changes, onSave }: { apps: AppSettings[]; changes: SettingChange[]; onSave: Save }) {
  const groups = useMemo(() => new Map(apps.flatMap((app) => (
    app.status === 'ok' ? app.groups.map((group) => [`${app.app}:${group.id}`, group] as const) : []
  ))), [apps])
  const timeline = useMemo(() => [
    ...changes.map((change) => ({ ...change, key: `pantau:${change.id}` })),
    ...apps.flatMap((app) => app.status === 'ok' ? (app.history ?? []).map((change) => ({
      ...change, key: `lokal:${app.app}:${change.id}`, app: app.app, result: 'lokal' as const, reason: null, error: null,
    })) : []),
  ].sort((a, b) => Date.parse(b.changedAt) - Date.parse(a.changedAt)), [apps, changes])
  const keyed = useMemo(() => timeline.map((change) => ({ source: change.app, id: change.key })), [timeline])
  const arrivals = useArrivals(keyed)

  return (
    <Panel
      id="atur-history-title"
      title="Riwayat perubahan"
      action={
        <Tag tone="muted">
          <Flip k={timeline.length} className="tabular-nums">
            {timeline.length}
          </Flip>
          {' perubahan'}
        </Tag>
      }
      className="min-h-64 flex-1 lg:min-h-0"
      bodyClassName="overflow-y-auto"
      scroller
    >
      {timeline.length === 0 ? (
        <p className="text-xs text-muted-foreground text-pretty"># belum ada perubahan.</p>
      ) : (
        <ul className="flex flex-col">
          <AnimatePresence initial={false}>
            {timeline.map((change) => {
              const group = groups.get(`${change.app}:${change.group}`)
              const immutable = readOnlyFields(group?.schema)
              const diff = diffSettings(change.before, change.after).filter(({ key }) => !immutable.includes(key))
              const arrived = arrivals.keys.has(feedKey({ source: change.app, id: change.key }))
              return (
                <motion.li
                  key={change.key}
                  layout="position"
                  variants={LINE_VARIANTS}
                  exit={{ opacity: 0, transition: SYNC }}
                  transition={{ layout: SYNC }}
                  className="relative isolate -mx-2 flex flex-col gap-1.5 border-b border-dashed border-border px-2 py-2.5 last:border-b-0"
                >
                  {arrived && <ArrivalGlow key={arrivals.batch} />}
                  <div className="flex items-center gap-2 text-xs @md:text-sm">
                    <Swatch source={change.app} />
                    <span className="min-w-0 flex-1 truncate">{group?.label ?? change.group}</span>
                    <Flip k={change.result}>
                      <Tag tone={RESULT[change.result].tone} pulse={change.result === 'pending'}>
                        {RESULT[change.result].label}
                      </Tag>
                    </Flip>
                  </div>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {`${formatDateTime(change.changedAt)} · ${change.app}`}
                  </p>
                  {diff.length > 0 && <ChangePreview changes={diff} schema={group?.schema} limit={3} />}
                  {change.reason && <p className="text-[11px] text-muted-foreground text-pretty">{`# ${change.reason}`}</p>}
                  {change.error && <p className="text-[11px] text-danger text-pretty">{`# ${change.error}`}</p>}
                  {change.result === 'lokal' && group && (
                    <RestoreSetting app={change.app} group={group} before={change.before} onSave={onSave} />
                  )}
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}
    </Panel>
  )
}
