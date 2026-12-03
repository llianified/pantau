'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useRef, useState } from 'react'
import { GroupEditor } from '@/components/atur/group-editor'
import { ErrorLine, Flip, gapFold } from '@/components/atur/motion-bits'
import { Panel, Stat, Swatch, Tag, type Tone } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { haptic, LINE_VARIANTS, PANEL_VARIANTS, SYNC } from '@/components/orders/touch'
import { ArrivalGlow, FOLD_PANEL, OpenRail, ToggleGlyph, usePressScan, useRevealOnOpen } from '@/components/touch/row-parts'
import { flattenLeaves, formatLeaf, leafShortLabel, readOnlyFields } from '@/lib/atur-calc'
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
  return (
    <Flip k={actor}>
      <Tag tone={known.tone}>{known.label}</Tag>
    </Flip>
  )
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
    <motion.dl variants={LINE_VARIANTS} className="grid shrink-0 grid-cols-3 gap-1.5">
      <Stat label="Grup" value={<AnimatedNumber value={groups.length} format="count" />} />
      <Stat
        label="Di luar pantau"
        value={
          <span className={cn('transition-colors', outside > 0 && 'text-danger')}>
            <AnimatedNumber value={outside} format="count" />
          </span>
        }
      />
      <Stat label="Terakhir" value={latest ? <Flip k={latest}>{formatDateTime(latest)}</Flip> : '—'} />
    </motion.dl>
  )
}

type Notice = { text: string; key: number }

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
  const reduceMotion = useReducedMotion()
  const [notice, setNotice] = useState<Notice | null>(null)
  const itemRef = useRef<HTMLLIElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const reveal = useRevealOnOpen(itemRef)
  const press = usePressScan()
  const bodyId = `atur-${app}-${group.id}`
  const immutable = readOnlyFields(group.schema)
  const leaves = flattenLeaves(group.value).filter((leaf) => !immutable.includes(String(leaf.path[0])))
  const toggle = leaves.length === 1 && typeof leaves[0].value === 'boolean' ? leaves[0].value : null
  const summary = toggle === null ? leaves.slice(0, SUMMARY_LEAVES) : []
  const more = toggle === null ? leaves.length - summary.length : 0

  function close() {
    onToggle()
    buttonRef.current?.focus()
  }

  return (
    <motion.li
      ref={itemRef}
      variants={LINE_VARIANTS}
      className="relative isolate flex flex-col border-b border-dashed border-border last:border-b-0"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation()
          close()
        }
      }}
    >
      {notice && <ArrivalGlow key={notice.key} />}
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => {
          setNotice(null)
          onToggle()
        }}
        onPointerDown={press.onPointerDown}
        className={cn(
          'group relative isolate flex w-full items-start gap-3 px-2 py-2.5 text-left transition-colors select-none hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none',
          open && 'bg-secondary/70',
        )}
      >
        {press.scan}
        <OpenRail open={open} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-center gap-2 text-xs @md:text-sm">
            <span className={cn('min-w-0 flex-1 truncate', open && 'font-bold')}>{group.label}</span>
            {group.operation === 'refresh' && <Tag tone="muted">aksi</Tag>}
            {toggle !== null && (
              <Flip k={String(toggle)}>
                <Tag tone={toggle ? 'success' : 'muted'}>{toggle ? 'on' : 'off'}</Tag>
              </Flip>
            )}
          </span>
          <AnimatePresence initial={false}>
            {!open && summary.length > 0 && (
              <motion.span
                key="summary"
                className="flex flex-wrap gap-x-3 gap-y-0.5 overflow-hidden text-[11px] tabular-nums"
                {...gapFold(4)}
                transition={SYNC}
              >
                {summary.map((leaf) => (
                  <span key={leaf.key} className="flex min-w-0 items-baseline gap-1">
                    <span className="max-w-40 truncate text-muted-foreground" title={leaf.key}>
                      {leafShortLabel(group.schema, leaf.path)}
                    </span>
                    <Flip k={formatLeaf(leaf.value)} className="font-bold">
                      {formatLeaf(leaf.value)}
                    </Flip>
                  </span>
                ))}
                {more > 0 && <span className="text-muted-foreground">{`+ ${more} lagi`}</span>}
              </motion.span>
            )}
          </AnimatePresence>
          <span className="flex items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
            <span className="min-w-0 flex-1 truncate">
              {group.updatedAt ? `diubah ${formatDateTime(group.updatedAt)}` : 'belum pernah diubah'}
            </span>
            <ActorTag actor={group.updatedBy} />
            <span className="sr-only">{`, grup ${group.id}`}</span>
          </span>
        </span>
        <ToggleGlyph open={open} />
      </button>

      <AnimatePresence initial={false}>
        {notice && !open && (
          <motion.p
            key={notice.key}
            role="status"
            className="flex items-center gap-2 overflow-hidden px-2 text-[11px]"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={SYNC}
          >
            <span className="mb-2 flex items-center gap-2">
              <Tag tone="success">ok</Tag>
              <span className="text-muted-foreground">{notice.text}</span>
            </span>
          </motion.p>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="panel"
            id={bodyId}
            role="region"
            aria-label={`Ubah ${group.label}`}
            className="overflow-hidden"
            {...FOLD_PANEL}
            {...reveal}
          >
            <motion.div
              variants={PANEL_VARIANTS}
              initial={reduceMotion ? false : 'hidden'}
              animate="show"
              className="border-t border-dashed border-border bg-secondary/30 px-3 pt-3 pb-3"
            >
              <GroupEditor
                app={app}
                group={group}
                onSave={onSave}
                onCancel={close}
                onDone={(text) => {
                  haptic([8, 50, 12])
                  setNotice({ text, key: Date.now() })
                  close()
                }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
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

  function toggle(groupId: string) {
    const next = open === groupId ? null : groupId
    haptic(next ? 9 : 5)
    setOpen(next)
  }

  return (
    <Panel
      id={id}
      title={`setting ${settings.app}`}
      action={
        <span className="flex items-center gap-2">
          <Swatch source={settings.app} />
          <Flip k={settings.status}>{status}</Flip>
        </span>
      }
      className="h-full"
      bodyClassName="overflow-y-auto"
      scroller
    >
      {settings.status === 'unconfigured' && (
        <motion.div variants={LINE_VARIANTS} className="flex flex-col gap-2 text-xs text-muted-foreground text-pretty">
          <p>{`# isi ${settings.missing.join(' + ')} di Vars pantau, lalu muat ulang.`}</p>
          <p>{`# url-nya alamat lengkap endpoint layanan ${settings.app}, misal https://<domain>/api/internal/pantau/settings.`}</p>
        </motion.div>
      )}
      {settings.status === 'error' && (
        <motion.div variants={LINE_VARIANTS}>
          <ErrorLine>{settings.error}</ErrorLine>
        </motion.div>
      )}
      {settings.status === 'ok' &&
        (settings.groups.length === 0 ? (
          <p className="text-xs text-muted-foreground"># app belum menyerahkan grup setting apa pun ke pantau.</p>
        ) : (
          <>
            <AppStats groups={settings.groups} />
            <ul className="-mx-2 flex flex-col">
              {settings.groups.map((group) => (
                <GroupRow
                  key={group.id}
                  app={settings.app}
                  group={group}
                  open={open === group.id}
                  onToggle={() => toggle(group.id)}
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
