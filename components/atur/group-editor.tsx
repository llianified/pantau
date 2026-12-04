'use client'

import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { useId, useMemo, useState } from 'react'
import { ChangePreview } from '@/components/atur/change-preview'
import { ChoicePicker } from '@/components/atur/choice-picker'
import { Collapse, ErrorLine, Flip } from '@/components/atur/motion-bits'
import { ENTER_EASE, haptic, LINE_VARIANTS, SNAP_SPRING } from '@/components/orders/touch'
import {
  type ChoiceValue,
  choiceFields,
  diffSettings,
  flattenLeaves,
  formatLeaf,
  isNullableTextField,
  type LeafEntry,
  leafLabel,
  MAX_REASON_LENGTH,
  parseLeafInput,
  readOnlyFields,
  setAtPath,
  validateSave,
} from '@/lib/atur-calc'
import type { SaveSettingInput, SaveSettingResult, SettingGroup, SettingsApp } from '@/lib/atur-types'
import { cn } from '@/lib/utils'

const FILTER_FROM = 10

const MODES = [
  { id: 'fields', label: 'isian' },
  { id: 'json', label: 'json' },
] as const

type Mode = (typeof MODES)[number]['id']

const SWAP = { duration: 0.2, ease: ENTER_EASE } as const

function listAt(value: unknown, key: string): ChoiceValue[] {
  const list = value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined
  return Array.isArray(list) ? list.filter((item): item is ChoiceValue => typeof item === 'string' || typeof item === 'number') : []
}

const buttonBase =
  'relative isolate inline-flex h-9 items-center justify-center overflow-hidden px-3 text-xs transition-[background-color,color,opacity,transform] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-50 disabled:active:scale-100'

const primaryClass = cn(buttonBase, 'flex-1 bg-foreground font-bold text-background hover:opacity-85')

const confirmClass = cn(buttonBase, 'flex-1 bg-warning font-bold text-background hover:opacity-90')

const secondaryClass = cn(buttonBase, 'border border-foreground hover:bg-foreground hover:text-background')

const inputClass =
  'h-7 min-w-0 flex-1 bg-transparent text-right text-sm tabular-nums caret-foreground outline-none placeholder:text-muted-foreground/50'

/** Underline that sweeps in from the left on focus; red and full while the value cannot be read. */
function FieldLine({ invalid }: { invalid?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-x-0 -bottom-px h-0.5 origin-left transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
        invalid ? 'scale-x-100 bg-danger' : 'scale-x-0 bg-foreground group-focus-within/field:scale-x-100',
      )}
    />
  )
}

function DirtyDot({ changed }: { changed: boolean }) {
  return (
    <AnimatePresence initial={false}>
      {changed && (
        <motion.span
          aria-hidden="true"
          className="mr-1.5 inline-block size-1.5 shrink-0 bg-warning align-middle"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={SNAP_SPRING}
        />
      )}
    </AnimatePresence>
  )
}

function Switch({ on, labelledBy, onToggle }: { on: boolean; labelledBy: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={labelledBy}
      onClick={() => {
        haptic(6)
        onToggle()
      }}
      className="group/switch flex h-6 shrink-0 items-center gap-2 px-1 text-[11px] focus-visible:outline-1 focus-visible:outline-foreground"
    >
      <Flip k={on ? 'on' : 'off'} className={cn('w-6 justify-items-end', on ? 'font-bold text-success' : 'text-muted-foreground')}>
        {on ? 'on' : 'off'}
      </Flip>
      <span
        aria-hidden="true"
        className={cn(
          'flex h-4 w-8 items-center border p-0.5 transition-colors duration-300',
          on ? 'border-success bg-success/15' : 'border-border group-hover/switch:border-muted-foreground',
        )}
      >
        <motion.span
          className={cn('block size-2.5 transition-colors duration-300', on ? 'bg-success' : 'bg-muted-foreground')}
          initial={false}
          animate={{ x: on ? 16 : 0 }}
          transition={SNAP_SPRING}
        />
      </span>
    </button>
  )
}

function LeafField({
  leaf,
  name,
  current,
  raw,
  invalid,
  prefix,
  onText,
  onToggle,
}: {
  leaf: LeafEntry
  name: string
  current: unknown
  raw: string | undefined
  invalid: boolean
  prefix: string
  onText: (text: string) => void
  onToggle: () => void
}) {
  const id = `${prefix}-${leaf.key}`
  const changed = current !== leaf.value
  const label = (
    <span
      className={cn('min-w-0 max-w-[60%] truncate transition-colors', changed ? 'text-foreground' : 'text-muted-foreground')}
      title={leaf.key}
    >
      <DirtyDot changed={changed} />
      {changed && <span className="sr-only">diubah: </span>}
      {name}
    </span>
  )

  if (typeof leaf.value === 'boolean') {
    return (
      <motion.div
        variants={LINE_VARIANTS}
        className="flex items-center justify-between gap-2 border-b border-dashed border-border pb-1 text-xs"
      >
        <span id={id}>{label}</span>
        <Switch on={current === true} labelledBy={id} onToggle={onToggle} />
      </motion.div>
    )
  }

  return (
    <motion.div variants={LINE_VARIANTS} className="flex flex-col gap-0.5">
      <div
        className={cn(
          'group/field relative flex items-center gap-2 border-b pb-1 text-xs transition-colors',
          changed ? 'border-foreground/60' : 'border-border',
        )}
      >
        <label htmlFor={id} className="contents">
          {label}
        </label>
        <AnimatePresence initial={false}>
          {changed && (
            <motion.span
              key="before"
              className="shrink-0 text-[11px] text-muted-foreground line-through decoration-muted-foreground/50 tabular-nums"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={SWAP}
            >
              <span className="sr-only">sebelumnya </span>
              {formatLeaf(leaf.value)}
            </motion.span>
          )}
        </AnimatePresence>
        <input
          id={id}
          autoComplete="off"
          inputMode={typeof leaf.value === 'number' ? 'decimal' : 'text'}
          value={raw ?? (current === null ? '' : String(current))}
          placeholder={leaf.value === null ? 'kosong' : undefined}
          onChange={(event) => onText(event.target.value)}
          aria-invalid={invalid || undefined}
          className={cn(inputClass, invalid && 'text-danger')}
        />
        <FieldLine invalid={invalid} />
      </div>
      <Collapse show={invalid} gap={2}>
        <p className="pt-0.5 text-[11px] text-danger"># angka saja, pakai titik untuk desimal.</p>
      </Collapse>
    </motion.div>
  )
}

function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  const group = useId()
  return (
    <LayoutGroup id={group}>
      <div role="group" aria-label="Cara mengubah" className="flex items-center border border-border p-0.5">
        {MODES.map((option) => {
          const selected = option.id === mode
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.id)}
              className={cn(
                'relative isolate inline-flex h-6 items-center px-2.5 text-[11px] transition-colors focus-visible:outline-1 focus-visible:outline-foreground',
                selected ? 'font-bold text-background' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {selected && (
                <motion.span
                  layoutId="mode"
                  aria-hidden="true"
                  className="absolute inset-0 -z-10 bg-foreground"
                  transition={SNAP_SPRING}
                />
              )}
              {option.label}
            </button>
          )
        })}
      </div>
    </LayoutGroup>
  )
}

/** A thin bar that runs under the send button while the app is being called. */
function SendingBar() {
  const reduceMotion = useReducedMotion()
  if (reduceMotion) return null
  return (
    <motion.span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-background/70"
      initial={{ x: '-100%' }}
      animate={{ x: '100%' }}
      transition={{ duration: 0.9, ease: 'easeInOut', repeat: Number.POSITIVE_INFINITY }}
    />
  )
}

export function GroupEditor({
  app,
  group,
  onSave,
  onCancel,
  onDone,
  preset,
}: {
  app: SettingsApp
  group: SettingGroup
  preset?: { value: unknown; reason: string }
  onSave: (input: SaveSettingInput) => Promise<SaveSettingResult>
  onCancel: () => void
  onDone: (message: string) => void
}) {
  const prefix = useId()
  // What the owner opened the form on; it is sent as `expected`, so the app refuses the save if it moved since.
  const [base] = useState(() => ({ value: group.value, updatedAt: group.updatedAt }))
  const [draft, setDraft] = useState<unknown>(() => preset ? preset.value : base.value)
  const [mode, setMode] = useState<Mode>(() => preset ? 'json' : 'fields')
  const [raw, setRaw] = useState<Record<string, string>>({})
  const [invalid, setInvalid] = useState<ReadonlySet<string>>(new Set())
  const [jsonText, setJsonText] = useState(() => preset ? JSON.stringify(preset.value, null, 2) : '')
  const [jsonError, setJsonError] = useState(false)
  const [filter, setFilter] = useState('')
  const [reason, setReason] = useState(() => preset?.reason ?? '')
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = group.operation === 'refresh'
  const immutable = useMemo(() => readOnlyFields(group.schema), [group.schema])
  const pickers = useMemo(() => (refresh ? [] : choiceFields(group.schema)), [refresh, group.schema])
  const leaves = useMemo(() => {
    const picked = new Set(pickers.map((field) => field.key))
    return flattenLeaves(base.value).filter((leaf) => !immutable.includes(String(leaf.path[0])) && !picked.has(String(leaf.path[0])))
  }, [base.value, immutable, pickers])
  const names = useMemo(() => new Map(leaves.map((leaf) => [leaf.key, leafLabel(group.schema, leaf.path)])), [leaves, group.schema])
  const draftLeaves = useMemo(() => new Map(flattenLeaves(draft).map((entry) => [entry.key, entry.value])), [draft])
  const changes = useMemo(() => diffSettings(base.value, draft), [base.value, draft])
  const problem = useMemo(
    () => (!refresh && changes.length > 0 ? validateSave({ value: draft, expected: base.value }, group) : null),
    [refresh, changes.length, base.value, group, draft],
  )
  const stale = group.updatedAt !== base.updatedAt
  const query = filter.trim().toLowerCase()
  const visible = query
    ? leaves.filter((leaf) => leaf.key.toLowerCase().includes(query) || names.get(leaf.key)?.toLowerCase().includes(query))
    : leaves
  const blocked = mode === 'fields' ? invalid.size > 0 : jsonError
  const canSave = refresh || (changes.length > 0 && !blocked && !problem)

  function setLeaf(leaf: LeafEntry, text: string) {
    setConfirming(false)
    setRaw((current) => ({ ...current, [leaf.key]: text }))
    const parsed = parseLeafInput(text, leaf.value, isNullableTextField(group.schema, leaf.path))
    setInvalid((current) => {
      const next = new Set(current)
      if (parsed.ok) next.delete(leaf.key)
      else next.add(leaf.key)
      return next
    })
    if (parsed.ok) setDraft((current: unknown) => setAtPath(current, leaf.path, parsed.value))
  }

  function switchMode(next: Mode) {
    if (next === mode) return
    haptic(6)
    setConfirming(false)
    if (next === 'json') {
      setJsonText(JSON.stringify(draft, null, 2))
      setJsonError(false)
    } else {
      setRaw({})
      setInvalid(new Set())
    }
    setMode(next)
  }

  function editJson(text: string) {
    setConfirming(false)
    setJsonText(text)
    try {
      setDraft(JSON.parse(text))
      setJsonError(false)
    } catch {
      setJsonError(true)
    }
  }

  async function submit() {
    haptic([6, 40, 10])
    setPending(true)
    setError(null)
    try {
      const result = await onSave({
        app,
        group: group.id,
        value: refresh ? {} : draft,
        expected: refresh ? {} : base.value,
        reason: reason.trim(),
      })
      if (result.error) {
        haptic([20, 60, 20])
        setError(result.error)
      } else onDone(refresh ? 'aksi dijalankan di app.' : `${changes.length} perubahan tersimpan di ${app}.`)
    } catch {
      setError('Gagal menghubungi server pantau.')
    } finally {
      setPending(false)
      setConfirming(false)
    }
  }

  const idleLabel = refresh ? (
    '[ jalankan ]'
  ) : changes.length > 0 ? (
    <>
      {'[ simpan '}
      <Flip k={changes.length} className="tabular-nums">
        {changes.length}
      </Flip>
      {' perubahan ]'}
    </>
  ) : (
    '[ simpan ]'
  )

  return (
    <div className="flex flex-col gap-3">
      <Collapse show={stale} gap={12} edge="bottom">
        <p role="status" className="flex items-start gap-2 border border-warning/50 bg-warning/5 p-2 text-[11px]">
          <span className="shrink-0 bg-warning px-1.5 font-bold text-background">!</span>
          <span className="text-pretty">nilai di app berubah sejak form ini dibuka. tutup lalu buka lagi untuk memuat nilai baru.</span>
        </p>
      </Collapse>

      {refresh ? (
        <dl className="flex flex-col gap-1">
          {leaves.map((leaf) => (
            <motion.div key={leaf.key} variants={LINE_VARIANTS} className="flex items-baseline gap-2 text-xs">
              <dt className="text-muted-foreground" title={leaf.key}>{names.get(leaf.key)}</dt>
              <span aria-hidden="true" className="min-w-4 flex-1 translate-y-[-0.25em] border-b border-dotted border-border" />
              <dd className="font-bold tabular-nums">{formatLeaf(leaf.value)}</dd>
            </motion.div>
          ))}
        </dl>
      ) : (
        <>
          <motion.div variants={LINE_VARIANTS} className="flex items-center justify-between gap-2">
            <ModeSwitch mode={mode} onChange={switchMode} />
            {mode === 'fields' && leaves.length > FILTER_FROM && (
              <div className="group/field relative">
                <input
                  type="search"
                  aria-label="Cari setting"
                  placeholder="cari…"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  className="h-6 w-32 min-w-0 border-b border-border bg-transparent text-xs outline-none placeholder:text-muted-foreground/60"
                />
                <FieldLine />
              </div>
            )}
          </motion.div>

          <AnimatePresence mode="wait" initial={false}>
            {mode === 'fields' ? (
              <motion.div
                key="fields"
                className="flex flex-col gap-2.5"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={SWAP}
              >
                {pickers.map((field) => (
                  <ChoicePicker
                    key={field.key}
                    field={field}
                    selected={listAt(draft, field.key)}
                    saved={listAt(base.value, field.key)}
                    onChange={(next) => {
                      setConfirming(false)
                      setDraft((value: unknown) => ({ ...(value && typeof value === 'object' ? value : {}), [field.key]: next }))
                    }}
                  />
                ))}
                {leaves.length === 0 && pickers.length === 0 && (
                  <p className="text-[11px] text-muted-foreground"># grup ini kosong; pakai json untuk menambah isi.</p>
                )}
                {visible.map((leaf) => (
                  <LeafField
                    key={leaf.key}
                    leaf={leaf}
                    name={names.get(leaf.key) ?? leaf.key}
                    current={draftLeaves.has(leaf.key) ? draftLeaves.get(leaf.key) : leaf.value}
                    raw={raw[leaf.key]}
                    invalid={invalid.has(leaf.key)}
                    prefix={prefix}
                    onText={(text) => setLeaf(leaf, text)}
                    onToggle={() => {
                      const current = draftLeaves.has(leaf.key) ? draftLeaves.get(leaf.key) : leaf.value
                      setConfirming(false)
                      setDraft((value: unknown) => setAtPath(value, leaf.path, !current))
                    }}
                  />
                ))}
                {query && visible.length === 0 && <p className="text-[11px] text-muted-foreground"># tidak ada yang cocok.</p>}
              </motion.div>
            ) : (
              <motion.div
                key="json"
                className="flex flex-col gap-1"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={SWAP}
              >
                <label htmlFor={`${prefix}-json`} className="sr-only">
                  {`Nilai ${group.label} dalam JSON`}
                </label>
                <textarea
                  id={`${prefix}-json`}
                  value={jsonText}
                  onChange={(event) => editJson(event.target.value)}
                  spellCheck={false}
                  rows={Math.min(16, Math.max(4, jsonText.split('\n').length))}
                  aria-invalid={jsonError || undefined}
                  className={cn(
                    'w-full resize-y border bg-transparent p-2 font-mono text-xs leading-relaxed normal-case outline-none transition-colors',
                    jsonError ? 'border-danger' : 'border-border focus:border-foreground',
                  )}
                />
                {immutable.length > 0 && (
                  <p className="text-[11px] text-muted-foreground">{`# ${immutable.join(', ')} hanya dibaca.`}</p>
                )}
                <Collapse show={jsonError} gap={4}>
                  <p className="text-[11px] text-danger"># json belum valid.</p>
                </Collapse>
              </motion.div>
            )}
          </AnimatePresence>

          <ChangePreview changes={changes} schema={group.schema} gap={12} />
          <Collapse show={Boolean(problem)} gap={12}>
            <ErrorLine size="11">
              <span className="normal-case">{problem}</span>
            </ErrorLine>
          </Collapse>
        </>
      )}

      <motion.div
        variants={LINE_VARIANTS}
        className="group/field relative flex items-center gap-2 border-b border-border pb-1 text-xs"
      >
        <label htmlFor={`${prefix}-reason`} className="shrink-0 text-muted-foreground">
          alasan:
        </label>
        <input
          id={`${prefix}-reason`}
          autoComplete="off"
          maxLength={MAX_REASON_LENGTH}
          placeholder="opsional, ikut tercatat di audit"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="h-7 min-w-0 flex-1 bg-transparent text-sm caret-foreground outline-none placeholder:text-muted-foreground/50"
        />
        <FieldLine />
      </motion.div>

      <Collapse show={Boolean(error)} gap={12}>
        <ErrorLine>{error}</ErrorLine>
      </Collapse>

      <motion.div variants={LINE_VARIANTS} className="relative">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={confirming ? 'confirm' : 'idle'}
            className="flex items-center gap-2"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={SWAP}
          >
            {confirming ? (
              <>
                <button type="button" className={confirmClass} disabled={pending} onClick={submit} aria-busy={pending}>
                  {pending ? (
                    <>
                      <span>
                        {'[ mengirim'}
                        <span aria-hidden="true" className="terminal-cursor ml-1" />
                        {' ]'}
                      </span>
                      <SendingBar />
                    </>
                  ) : (
                    `[ ya, kirim ke ${app} ]`
                  )}
                </button>
                <button type="button" className={secondaryClass} disabled={pending} onClick={() => setConfirming(false)}>
                  [batal]
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className={primaryClass}
                  disabled={!canSave}
                  onClick={() => {
                    haptic(8)
                    setConfirming(true)
                  }}
                >
                  <span>{idleLabel}</span>
                </button>
                <button type="button" className={secondaryClass} onClick={onCancel}>
                  [tutup]
                </button>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </div>
  )
}
