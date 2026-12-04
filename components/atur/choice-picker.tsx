'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useDeferredValue, useId, useMemo, useState } from 'react'
import { Flip } from '@/components/atur/motion-bits'
import { haptic, LINE_VARIANTS, SNAP_SPRING } from '@/components/orders/touch'
import type { ChoiceField, ChoiceValue, FieldChoice } from '@/lib/atur-calc'
import { cn } from '@/lib/utils'

const SHOWN = 40
const ALL = ''

const number = new Intl.NumberFormat('id-ID')

function Mark({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'mt-0.5 flex size-3.5 shrink-0 items-center justify-center border text-[9px] font-bold leading-none transition-colors',
        on ? 'border-foreground bg-foreground text-background' : 'border-muted-foreground',
      )}
    >
      {on ? 'x' : ''}
    </span>
  )
}

function ChoiceText({ choice, value }: { choice: FieldChoice | undefined; value: ChoiceValue }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
      <span className="text-xs leading-snug normal-case text-pretty">
        <span className="mr-1.5 tabular-nums text-muted-foreground">#{value}</span>
        {choice ? choice.label : 'tidak ada di daftar app saat ini'}
      </span>
      {choice && (choice.group || choice.note) && (
        <span className="text-[11px] leading-snug text-muted-foreground lowercase tabular-nums">
          {[choice.group, choice.note].filter(Boolean).join(' · ')}
        </span>
      )}
    </span>
  )
}

/** A list setting edited by ticking the app's own options; the stored value stays the list of their ids. */
export function ChoicePicker({
  field,
  selected,
  saved,
  onChange,
}: {
  field: ChoiceField
  selected: readonly ChoiceValue[]
  saved: readonly ChoiceValue[]
  onChange: (next: ChoiceValue[]) => void
}) {
  const prefix = useId()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState(ALL)
  const deferredQuery = useDeferredValue(query)

  const byValue = useMemo(() => new Map(field.options.map((option) => [option.value, option])), [field.options])
  const groups = useMemo(() => [...new Set(field.options.map((option) => option.group).filter(Boolean))], [field.options])
  const chosen = useMemo(() => new Set(selected), [selected])
  const before = useMemo(() => new Set(saved), [saved])
  const added = selected.filter((value) => !before.has(value)).length
  const removed = saved.filter((value) => !chosen.has(value)).length
  const full = field.max !== null && selected.length >= field.max

  const matches = useMemo(() => {
    const words = deferredQuery.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return field.options.filter((option) => {
      if (group !== ALL && option.group !== group) return false
      if (words.length === 0) return true
      const text = `${option.value} ${option.label} ${option.group}`.toLowerCase()
      return words.every((word) => text.includes(word))
    })
  }, [field.options, deferredQuery, group])
  const shown = matches.slice(0, SHOWN)

  function toggle(value: ChoiceValue) {
    if (!chosen.has(value) && full) return
    haptic(6)
    onChange(chosen.has(value) ? selected.filter((item) => item !== value) : [...selected, value])
  }

  return (
    <motion.section variants={LINE_VARIANTS} aria-labelledby={`${prefix}-title`} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2 border-b border-border pb-1 text-xs">
        <h3 id={`${prefix}-title`} className="min-w-0 truncate text-muted-foreground" title={field.key}>
          {field.title}
        </h3>
        <span className="shrink-0 text-[11px] tabular-nums">
          <Flip k={selected.length} className="font-bold">
            {selected.length}
          </Flip>
          {field.max !== null && <span className="text-muted-foreground">{` / ${field.max}`}</span>}
          {' dipilih'}
          {(added > 0 || removed > 0) && (
            <span className="ml-1.5 text-warning">{[added > 0 && `+${added}`, removed > 0 && `−${removed}`].filter(Boolean).join(' ')}</span>
          )}
        </span>
      </div>

      {selected.length === 0 ? (
        <p className="text-[11px] text-muted-foreground"># belum ada yang dipilih; centang dari daftar di bawah.</p>
      ) : (
        <ul aria-label={`${field.title} terpilih`} className="flex flex-col">
          <AnimatePresence initial={false}>
            {selected.map((value) => (
              <motion.li
                key={String(value)}
                layout="position"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={SNAP_SPRING}
                className="overflow-hidden"
              >
                <div className="flex items-start gap-2 border-b border-dashed border-border py-1.5">
                  {!before.has(value) && <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 bg-warning" />}
                  <ChoiceText choice={byValue.get(value)} value={value} />
                  <button
                    type="button"
                    onClick={() => toggle(value)}
                    aria-label={`Hapus #${value}`}
                    className="h-6 shrink-0 px-1 text-[11px] text-muted-foreground transition-colors hover:text-danger focus-visible:outline-1 focus-visible:outline-foreground"
                  >
                    [hapus]
                  </button>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      {field.options.length === 0 ? (
        <p className="text-[11px] text-muted-foreground"># app belum mengirim daftar pilihan; pakai json untuk mengisi id.</p>
      ) : (
        <div className="flex flex-col gap-1.5 border border-border p-2">
          <div className="flex items-center gap-2">
            <input
              type="search"
              aria-label={`Cari ${field.title}`}
              placeholder="cari nama atau id…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-7 min-w-0 flex-1 border-b border-border bg-transparent text-xs normal-case outline-none placeholder:text-muted-foreground/60 focus:border-foreground"
            />
            {groups.length > 1 && (
              <select
                aria-label="Saring grup"
                value={group}
                onChange={(event) => setGroup(event.target.value)}
                className="h-7 max-w-[45%] shrink-0 border-b border-border bg-background text-xs outline-none focus:border-foreground"
              >
                <option value={ALL}>semua</option>
                {groups.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {shown.length === 0 ? (
            <p className="py-1 text-[11px] text-muted-foreground"># tidak ada yang cocok.</p>
          ) : (
            <ul aria-label={`Pilihan ${field.title}`} className="flex max-h-80 flex-col overflow-y-auto overscroll-contain">
              {shown.map((option) => {
                const on = chosen.has(option.value)
                return (
                  <li key={String(option.value)}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      disabled={!on && full}
                      onClick={() => toggle(option.value)}
                      className={cn(
                        'flex w-full items-start gap-2 border-b border-dashed border-border py-1.5 transition-colors hover:bg-foreground/5 focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-foreground disabled:opacity-40 disabled:hover:bg-transparent',
                        on && 'bg-foreground/5',
                      )}
                    >
                      <Mark on={on} />
                      <ChoiceText choice={option} value={option.value} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          <p className="text-[11px] text-muted-foreground tabular-nums">
            {matches.length > SHOWN
              ? `# ${SHOWN} dari ${number.format(matches.length)} ditampilkan; persempit pencarian.`
              : `# ${number.format(matches.length)} pilihan.`}
            {full && ' batas maksimal tercapai.'}
          </p>
        </div>
      )}
    </motion.section>
  )
}
