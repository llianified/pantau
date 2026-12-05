'use client'

import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { Flip } from '@/components/atur/motion-bits'
import { Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { SYNC } from '@/components/orders/touch'
import type { AturData, SettingGroup } from '@/lib/atur-types'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'

type Holder = 'pantau' | 'luar' | 'otomatis' | 'belum'

const HOLDER: Record<Holder, { label: string; className: string }> = {
  pantau: { label: 'pantau', className: 'bg-background' },
  luar: { label: 'di luar pantau', className: 'bg-danger' },
  otomatis: { label: 'otomatis', className: 'bg-info' },
  belum: { label: 'belum disentuh', className: 'border border-dashed border-background/60' },
}

function holderOf(group: SettingGroup): Holder {
  if (group.updatedBy === 'pantau') return 'pantau'
  if (group.updatedBy === 'admin lokal') return 'luar'
  if (group.updatedBy === 'otomatis') return 'otomatis'
  return 'belum'
}

/** Who last touched each managed group, across both apps: the point of /atur is that this bar ends up all pantau. */
export function ControlCard({ data }: { data: AturData }) {
  const reduceMotion = useReducedMotion()
  const firstPaint = useRef(true)
  useEffect(() => {
    firstPaint.current = false
  }, [])
  const groups = data.apps.flatMap((app) => (app.status === 'ok' ? app.groups.map((group) => ({ app: app.app, group })) : []))
  const holders = groups.map(({ app, group }) => ({ key: `${app}:${group.id}`, label: group.label, holder: holderOf(group) }))
  const count = (holder: Holder) => holders.filter((item) => item.holder === holder).length
  const connected = data.apps.filter((app) => app.status === 'ok').length
  const failed = data.changes.filter((change) => change.result === 'gagal').length
  const lastOk = data.changes.find((change) => change.result === 'ok')
  const outside = count('luar')

  const state = connected < data.apps.length ? 'partial' : outside > 0 ? `outside-${outside}` : 'held'
  const tag = (
    <Flip k={state}>
      {connected < data.apps.length ? (
        <Tag tone="warning">belum lengkap</Tag>
      ) : outside > 0 ? (
        <Tag tone="danger">{`${outside} di luar pantau`}</Tag>
      ) : (
        <Tag tone="success">terkendali</Tag>
      )}
    </Flip>
  )

  return (
    <section
      aria-labelledby="atur-control-title"
      className="@container flex shrink-0 flex-col gap-4 bg-foreground p-4 text-background sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <h2 id="atur-control-title" className="font-bold">
          <span aria-hidden="true">$ </span>atur --status
        </h2>
        {tag}
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="flex items-baseline gap-2 font-bold tracking-tight tabular-nums">
          <span className="font-sans text-4xl @md:text-5xl">
            <AnimatedNumber value={count('pantau')} format="count" />
          </span>
          <span className="text-xl opacity-60 @md:text-2xl">{`/ ${holders.length}`}</span>
          <span className="text-xs font-normal opacity-70">grup</span>
        </p>
        <p className="text-xs opacity-70 text-pretty">
          # grup yang terakhir diubah dari pantau. sisanya diubah di admin app, oleh app sendiri, atau belum pernah disentuh.
        </p>
      </div>

      {holders.length > 0 && (
        <div className="flex flex-col gap-2">
          <ol aria-label="Pemegang tiap grup" className="flex h-3 gap-0.5">
            {holders.map((item, index) => (
              <li key={item.key} className="relative min-w-1 flex-1" title={`${item.label}: ${HOLDER[item.holder].label}`}>
                {/* Keyed by holder: when a group changes hands its cell prints in again, so the takeover is visible. */}
                <motion.span
                  key={item.holder}
                  aria-hidden="true"
                  initial={reduceMotion ? false : { scaleX: 0, opacity: 0.4 }}
                  animate={{ scaleX: 1, opacity: 1 }}
                  transition={{ ...SYNC, delay: firstPaint.current ? index * 0.035 : 0 }}
                  className={cn('absolute inset-0 origin-left', HOLDER[item.holder].className)}
                />
                <span className="sr-only">{`${item.label}: ${HOLDER[item.holder].label}`}</span>
              </li>
            ))}
          </ol>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
            {(Object.keys(HOLDER) as Holder[])
              .filter((holder) => count(holder) > 0)
              .map((holder) => (
                <li key={holder} className="flex items-center gap-1.5">
                  <span aria-hidden="true" className={cn('inline-block size-2', HOLDER[holder].className)} />
                  <span className="opacity-80">{`${HOLDER[holder].label} ${count(holder)}`}</span>
                </li>
              ))}
          </ul>
        </div>
      )}

      <dl className="flex flex-col gap-1.5">
        <Stat layout="row" label="App tersambung" value={`${connected} / ${data.apps.length}`} />
        <Stat layout="row" label="Gagal dikirim" value={<AnimatedNumber value={failed} format="count" />} />
        <Stat layout="row" label="Terakhir dari pantau" value={lastOk ? formatDateTime(lastOk.changedAt) : '—'} />
      </dl>
    </section>
  )
}
