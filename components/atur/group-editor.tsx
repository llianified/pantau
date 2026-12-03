'use client'

import { useId, useMemo, useState } from 'react'
import { ChangePreview } from '@/components/atur/change-preview'
import {
  diffSettings,
  flattenLeaves,
  formatLeaf,
  type LeafEntry,
  MAX_REASON_LENGTH,
  parseLeafInput,
  schemaError,
  setAtPath,
} from '@/lib/atur-calc'
import type { SaveSettingInput, SaveSettingResult, SettingGroup, SettingsApp } from '@/lib/atur-types'
import { cn } from '@/lib/utils'

const FILTER_FROM = 10

export const smallActionClass =
  'inline-flex h-6 items-center px-1 text-[11px] text-muted-foreground transition-colors hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none disabled:opacity-50 aria-pressed:bg-foreground aria-pressed:text-background'

const primaryClass =
  'h-9 flex-1 bg-foreground px-3 text-xs font-bold text-background transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-50'

const secondaryClass =
  'h-9 border border-foreground px-3 text-xs transition-colors hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-50'

const fieldClass =
  'flex items-center gap-2 border-b border-foreground pb-1 text-xs focus-within:border-b-2 focus-within:pb-[3px]'

const inputClass =
  'h-7 min-w-0 flex-1 bg-transparent text-right text-sm tabular-nums caret-foreground outline-none placeholder:text-muted-foreground/50'

function LeafField({
  leaf,
  current,
  raw,
  invalid,
  prefix,
  onText,
  onToggle,
}: {
  leaf: LeafEntry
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
    <span className="min-w-0 max-w-[60%] truncate text-muted-foreground" title={leaf.key}>
      {changed && <span aria-hidden="true">{'* '}</span>}
      {leaf.key}
    </span>
  )

  if (typeof leaf.value === 'boolean') {
    return (
      <div className="flex items-center justify-between gap-2 border-b border-dashed border-border pb-1 text-xs">
        <span id={id}>{label}</span>
        <button
          type="button"
          role="switch"
          aria-checked={current === true}
          aria-labelledby={id}
          onClick={onToggle}
          className={cn(smallActionClass, current === true && 'bg-foreground font-bold text-background')}
        >
          {current === true ? '[on]' : '[off]'}
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-0.5">
      <div className={fieldClass}>
        <label htmlFor={id} className="contents">
          {label}
        </label>
        {changed && (
          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
            <span className="sr-only">sebelumnya </span>
            {`${formatLeaf(leaf.value)} →`}
          </span>
        )}
        <input
          id={id}
          autoComplete="off"
          inputMode={typeof leaf.value === 'number' ? 'decimal' : 'text'}
          value={raw ?? (current === null ? '' : String(current))}
          placeholder={leaf.value === null ? 'kosong' : undefined}
          onChange={(event) => onText(event.target.value)}
          aria-invalid={invalid || undefined}
          className={inputClass}
        />
      </div>
      {invalid && <p className="text-[11px] text-danger"># angka saja, pakai titik untuk desimal.</p>}
    </div>
  )
}

export function GroupEditor({
  app,
  group,
  onSave,
  onCancel,
  onDone,
}: {
  app: SettingsApp
  group: SettingGroup
  onSave: (input: SaveSettingInput) => Promise<SaveSettingResult>
  onCancel: () => void
  onDone: (message: string) => void
}) {
  const prefix = useId()
  // What the owner opened the form on; it is sent as `expected`, so the app refuses the save if it moved since.
  const [base] = useState(() => ({ value: group.value, updatedAt: group.updatedAt }))
  const [draft, setDraft] = useState<unknown>(base.value)
  const [mode, setMode] = useState<'fields' | 'json'>('fields')
  const [raw, setRaw] = useState<Record<string, string>>({})
  const [invalid, setInvalid] = useState<ReadonlySet<string>>(new Set())
  const [jsonText, setJsonText] = useState('')
  const [jsonError, setJsonError] = useState(false)
  const [filter, setFilter] = useState('')
  const [reason, setReason] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = group.operation === 'refresh'
  const leaves = useMemo(() => flattenLeaves(base.value), [base.value])
  const draftLeaves = useMemo(() => new Map(flattenLeaves(draft).map((entry) => [entry.key, entry.value])), [draft])
  const changes = useMemo(() => diffSettings(base.value, draft), [base.value, draft])
  const problem = useMemo(
    () => (!refresh && changes.length > 0 ? schemaError(group.schema, draft) : null),
    [refresh, changes.length, group.schema, draft],
  )
  const stale = group.updatedAt !== base.updatedAt
  const query = filter.trim().toLowerCase()
  const visible = query ? leaves.filter((leaf) => leaf.key.toLowerCase().includes(query)) : leaves
  const blocked = mode === 'fields' ? invalid.size > 0 : jsonError
  const canSave = refresh || (changes.length > 0 && !blocked && !problem)

  function setLeaf(leaf: LeafEntry, text: string) {
    setConfirming(false)
    setRaw((current) => ({ ...current, [leaf.key]: text }))
    const parsed = parseLeafInput(text, leaf.value)
    setInvalid((current) => {
      const next = new Set(current)
      if (parsed.ok) next.delete(leaf.key)
      else next.add(leaf.key)
      return next
    })
    if (parsed.ok) setDraft((current: unknown) => setAtPath(current, leaf.path, parsed.value))
  }

  function switchMode(next: 'fields' | 'json') {
    if (next === mode) return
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
      if (result.error) setError(result.error)
      else onDone(refresh ? 'aksi dijalankan di app.' : `${changes.length} perubahan tersimpan di ${app}.`)
    } catch {
      setError('Gagal menghubungi server pantau.')
    } finally {
      setPending(false)
      setConfirming(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {stale && (
        <p role="status" className="flex items-start gap-2 text-[11px]">
          <span className="shrink-0 bg-warning px-1.5 font-bold text-background">!</span>
          <span className="text-pretty">nilai di app berubah sejak form ini dibuka. tutup lalu buka lagi untuk memuat nilai baru.</span>
        </p>
      )}

      {refresh ? (
        <dl className="flex flex-col gap-1">
          {leaves.map((leaf) => (
            <div key={leaf.key} className="flex items-baseline gap-2 text-xs">
              <dt className="text-muted-foreground">{leaf.key}</dt>
              <span aria-hidden="true" className="min-w-4 flex-1 translate-y-[-0.25em] border-b border-dotted border-border" />
              <dd className="font-bold tabular-nums">{formatLeaf(leaf.value)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <div role="group" aria-label="Cara mengubah" className="flex items-center gap-1">
              <button type="button" aria-pressed={mode === 'fields'} onClick={() => switchMode('fields')} className={smallActionClass}>
                [isian]
              </button>
              <button type="button" aria-pressed={mode === 'json'} onClick={() => switchMode('json')} className={smallActionClass}>
                [json]
              </button>
            </div>
            {mode === 'fields' && leaves.length > FILTER_FROM && (
              <input
                type="search"
                aria-label="Cari setting"
                placeholder="cari…"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="h-6 w-32 min-w-0 border-b border-border bg-transparent text-xs outline-none placeholder:text-muted-foreground/60 focus:border-foreground"
              />
            )}
          </div>

          {mode === 'fields' ? (
            <div className="flex flex-col gap-2.5">
              {leaves.length === 0 && <p className="text-[11px] text-muted-foreground"># grup ini kosong; pakai [json] untuk menambah isi.</p>}
              {visible.map((leaf) => (
                <LeafField
                  key={leaf.key}
                  leaf={leaf}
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
            </div>
          ) : (
            <div className="flex flex-col gap-1">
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
                className="w-full resize-y border border-border bg-transparent p-2 font-mono text-xs leading-relaxed normal-case outline-none focus:border-foreground"
              />
              {jsonError && <p className="text-[11px] text-danger"># json belum valid.</p>}
            </div>
          )}

          <ChangePreview changes={changes} />
          {problem && (
            <p role="alert" className="flex items-start gap-2 text-[11px]">
              <span className="shrink-0 bg-danger px-1.5 font-bold text-background">err</span>
              <span className="text-pretty normal-case">{problem}</span>
            </p>
          )}
        </>
      )}

      <div className={fieldClass}>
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
      </div>

      {error && (
        <p role="alert" className="flex items-start gap-2 text-xs">
          <span className="shrink-0 bg-danger px-1.5 font-bold text-background">err</span>
          <span className="text-pretty">{error}</span>
        </p>
      )}

      <div className="flex items-center gap-2">
        {confirming ? (
          <>
            <button type="button" className={primaryClass} disabled={pending} onClick={submit}>
              {pending ? '[ mengirim… ]' : `[ ya, kirim ke ${app} ]`}
            </button>
            <button type="button" className={secondaryClass} disabled={pending} onClick={() => setConfirming(false)}>
              [batal]
            </button>
          </>
        ) : (
          <>
            <button type="button" className={primaryClass} disabled={!canSave} onClick={() => setConfirming(true)}>
              {refresh ? '[ jalankan ]' : changes.length > 0 ? `[ simpan ${changes.length} perubahan ]` : '[ simpan ]'}
            </button>
            <button type="button" className={secondaryClass} onClick={onCancel}>
              [tutup]
            </button>
          </>
        )}
      </div>
    </div>
  )
}
