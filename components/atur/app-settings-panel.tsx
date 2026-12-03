'use client'

import { motion } from 'motion/react'
import { useState } from 'react'
import { GroupEditor } from '@/components/atur/group-editor'
import { Panel, Stat, Swatch, Tag, type Tone } from '@/components/dashboard/panel'
import { LINE_VARIANTS } from '@/components/orders/touch'
import { flattenLeaves, formatLeaf } from '@/lib/atur-calc'
import type { AppSettings, SaveSettingInput, SaveSettingResult, SettingGroup } from '@/lib/atur-types'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'

const ACTOR: Record<string, { label: string; tone: Tone }> = {
  pantau: { label: 'pantau', tone: 'muted' },
  'admin lokal': { label: 'di luar pantau', tone: 'alert' },
  otomatis: { label: 'otomatis', tone: 'info' },
}

function ActorTag({ actor }: { actor: string | null }) {
  if (!actor) return null
  const known = ACTOR[actor] ?? { label: actor, tone: 'muted' as const }
  return <Tag tone={known.tone}>{known.label}</Tag>
}

const SUMMARY_LEAVES = 3

function AppStats({ groups }: { groups: SettingGroup[] }) {
  const outside = groups.filter((group) => group.updatedBy === 'admin lokal').length
  const latest = groups
    .map((group) => group.updatedAt)
    .filter((at): at is string => at !== null)
    .sort()
    .at(-1)
  return (
    <dl className="grid shrink-0 grid-cols-3 gap-1.5">
      <Stat label="Grup" value={groups.length} />
      <Stat label="Di luar pantau" value={<span className={cn(outside > 0 && 'text-danger')}>{outside}</span>} />
      <Stat label="Terakhir" value={latest ? formatDateTime(latest) : '—'} />
    </dl>
  )
}

function GroupRow({
  app,
  group,
  open,
  onToggle,
  onSave,
}: {
  app: AppSettings['app']
  group: SettingGroup
  open: boolean
  onToggle: () => void
  onSave: (input: SaveSettingInput) => Promise<SaveSettingResult>
}) {
  const [notice, setNotice] = useState<string | null>(null)
  const bodyId = `atur-${app}-${group.id}`
  const leaves = flattenLeaves(group.value)
  const toggle = leaves.length === 1 && typeof leaves[0].value === 'boolean' ? leaves[0].value : null
  const summary = toggle === null ? leaves.slice(0, SUMMARY_LEAVES) : []
  const more = toggle === null ? leaves.length - summary.length : 0

  return (
    <motion.li variants={LINE_VARIANTS} className="flex flex-col border-b border-dashed border-border last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => {
          setNotice(null)
          onToggle()
        }}
        className={cn(
          'flex w-full flex-col gap-1 py-2.5 text-left transition-colors hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-inset',
          open && 'font-bold',
        )}
      >
        <span className="flex items-center gap-2 text-xs @md:text-sm">
          <span aria-hidden="true" className="w-3 shrink-0 text-muted-foreground">
            {open ? '−' : '+'}
          </span>
          <span className="min-w-0 flex-1 truncate">{group.label}</span>
          {group.operation === 'refresh' && <Tag tone="muted">aksi</Tag>}
          {toggle !== null && <Tag tone={toggle ? 'success' : 'muted'}>{toggle ? 'on' : 'off'}</Tag>}
        </span>
        {!open && summary.length > 0 && (
          <span className="flex flex-wrap gap-x-3 gap-y-0.5 pl-5 text-[11px] font-normal tabular-nums">
            {summary.map((leaf) => (
              <span key={leaf.key} className="flex min-w-0 items-baseline gap-1">
                <span className="max-w-40 truncate text-muted-foreground">{leaf.path.at(-1)}</span>
                <span className="font-bold">{formatLeaf(leaf.value)}</span>
              </span>
            ))}
            {more > 0 && <span className="text-muted-foreground">{`+ ${more} lagi`}</span>}
          </span>
        )}
        <span className="flex items-center gap-2 pl-5 text-[11px] font-normal text-muted-foreground tabular-nums">
          <span className="min-w-0 flex-1 truncate">
            {group.updatedAt ? `diubah ${formatDateTime(group.updatedAt)}` : 'belum pernah diubah'}
          </span>
          <ActorTag actor={group.updatedBy} />
          <span className="sr-only">{`, grup ${group.id}`}</span>
        </span>
      </button>
      {notice && !open && (
        <p role="status" className="pb-2 pl-5 text-[11px] text-muted-foreground">
          <span aria-hidden="true">{'> '}</span>
          {notice}
        </p>
      )}
      {open && (
        <div id={bodyId} className="pb-3 pl-5">
          <GroupEditor
            app={app}
            group={group}
            onSave={onSave}
            onCancel={onToggle}
            onDone={(message) => {
              setNotice(message)
              onToggle()
            }}
          />
        </div>
      )}
    </motion.li>
  )
}

export function AppSettingsPanel({
  settings,
  onSave,
}: {
  settings: AppSettings
  onSave: (input: SaveSettingInput) => Promise<SaveSettingResult>
}) {
  const [open, setOpen] = useState<string | null>(null)
  const id = `atur-${settings.app}-title`
  const status =
    settings.status === 'ok' ? (
      <Tag tone="muted">{`${settings.groups.length} grup`}</Tag>
    ) : settings.status === 'unconfigured' ? (
      <Tag tone="warning">belum disambung</Tag>
    ) : (
      <Tag tone="danger">err</Tag>
    )

  return (
    <Panel
      id={id}
      title={`setting ${settings.app}`}
      action={
        <span className="flex items-center gap-2">
          <Swatch source={settings.app} />
          {status}
        </span>
      }
      className="h-full"
      bodyClassName="overflow-y-auto"
      scroller
    >
      {settings.status === 'unconfigured' && (
        <div className="flex flex-col gap-2 text-xs text-muted-foreground text-pretty">
          <p>{`# isi ${settings.missing.join(' + ')} di Vars pantau, lalu muat ulang.`}</p>
          <p>{`# url-nya alamat lengkap endpoint layanan ${settings.app}, misal https://<domain>/api/internal/pantau/settings.`}</p>
        </div>
      )}
      {settings.status === 'error' && (
        <p role="alert" className="flex items-start gap-2 text-xs">
          <span className="shrink-0 bg-danger px-1.5 font-bold text-background">err</span>
          <span className="text-pretty">{settings.error}</span>
        </p>
      )}
      {settings.status === 'ok' &&
        (settings.groups.length === 0 ? (
          <p className="text-xs text-muted-foreground"># app belum menyerahkan grup setting apa pun ke pantau.</p>
        ) : (
          <>
          <AppStats groups={settings.groups} />
          <ul className="flex flex-col">
            {settings.groups.map((group) => (
              <GroupRow
                key={group.id}
                app={settings.app}
                group={group}
                open={open === group.id}
                onToggle={() => setOpen((current) => (current === group.id ? null : group.id))}
                onSave={onSave}
              />
            ))}
          </ul>
          </>
        ))}
      <p className="mt-auto text-[11px] leading-snug text-muted-foreground text-pretty">
        # nilai dibaca langsung dari app. perubahan divalidasi di pantau dan di app, lalu tercatat di kedua audit.
      </p>
    </Panel>
  )
}
