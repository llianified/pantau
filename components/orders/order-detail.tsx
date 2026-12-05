'use client'

import { ArrowUpRight } from 'lucide-react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { Swatch, Tag } from '@/components/dashboard/panel'
import { Scrambled, useScramble } from '@/components/motion/scramble'
import { TiltPanel } from '@/components/motion/tilt-panel'
import { OrderTimeline } from '@/components/orders/order-timeline'
import {
  haptic,
  LINE_VARIANTS,
  PANEL_VARIANTS,
  SNAP_SPRING,
  useMediaQuery,
  useNow,
} from '@/components/orders/touch'
import { formatIDR, formatUSD } from '@/lib/format'
import { formatClock, msBetween, netMargin, statusLabel } from '@/lib/order-detail'
import type { FeedOrder } from '@/lib/order-types'
import { ISSUE_TONE } from '@/lib/status-tones'
import { cn } from '@/lib/utils'
import { hasOddWaCode, WA_CODE_DIGITS } from '@/lib/wa-code'

type Tone = 'danger' | 'success' | 'warning' | 'muted'

export type Line = { label: string; value: React.ReactNode; tone?: Tone; caseSensitive?: boolean }

const toneText: Record<Tone, string> = {
  danger: 'text-danger',
  success: 'text-success',
  warning: 'text-warning',
  muted: 'text-muted-foreground',
}

export const SIDES = ['sisi user', 'sisi admin'] as const

// Tabs swap when a flick is this fast (px/s), regardless of how far the finger travelled.
const FLICK_VELOCITY = 380

// Shown once per page load on touch screens, so the swipe between sides is discoverable without a tooltip.
let swipeHintShown = false

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Jakarta',
  })
}

export function Lines({ lines }: { lines: Line[] }) {
  return (
    <dl className="flex flex-col">
      {lines.map((line) => (
        <motion.div key={line.label} variants={LINE_VARIANTS} className="flex items-baseline gap-2 py-1 text-xs">
          <dt className="flex min-w-0 flex-1 items-baseline gap-2 text-muted-foreground">
            <span className="shrink-0">{line.label}</span>
            <span aria-hidden="true" className="min-w-3 flex-1 translate-y-[-0.25em] border-b border-dotted border-border" />
          </dt>
          <dd
            className={cn(
              'max-w-[62%] truncate text-right tabular-nums',
              line.caseSensitive && 'normal-case',
              line.tone && toneText[line.tone],
            )}
          >
            {line.value}
          </dd>
        </motion.div>
      ))}
    </dl>
  )
}

export function CopyId({ id, what = 'id order' }: { id: string; what?: string }) {
  const [copied, setCopied] = useState(false)
  const progress = useScramble(copied, 420)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(id)
      setCopied(true)
      haptic([6, 40, 6])
    } catch {
      // Clipboard access can be refused inside some embedded browsers; the id stays visible to copy by hand.
    }
  }

  return (
    <motion.button
      type="button"
      onClick={copy}
      whileTap={{ scale: 0.95 }}
      aria-label={`salin ${what} ${id}`}
      className="inline-flex h-7 max-w-full items-center gap-1.5 border border-dashed border-border px-2 text-[11px] transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground pointer-coarse:h-9"
    >
      <span className="text-muted-foreground">#</span>
      <span className="truncate normal-case tabular-nums">{id}</span>
      <span aria-live="polite" className={cn('shrink-0 font-bold', copied ? 'text-success' : 'text-muted-foreground')}>
        <Scrambled text={copied ? 'tersalin' : 'salin'} progress={progress} salt={3} />
      </span>
    </motion.button>
  )
}

export function SidePanel({ title, lines, note, heading }: { title: string; lines: Line[]; note?: string; heading: boolean }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col">
      {heading && (
        <motion.h4 variants={LINE_VARIANTS} className="mb-1 text-[11px] font-bold text-muted-foreground">
          {'// '}
          {title}
        </motion.h4>
      )}
      <Lines lines={lines} />
      {note && (
        <motion.p variants={LINE_VARIANTS} className="mt-1 text-[11px] text-muted-foreground text-pretty">
          {note}
        </motion.p>
      )}
    </section>
  )
}

/** Below lg the two sides share one slot: a tab strip whose indicator tracks the finger, over a draggable track. */
export function SwipeSides({ panels, label = 'sisi order' }: { panels: [React.ReactNode, React.ReactNode]; label?: string }) {
  const uid = useId()
  const reduceMotion = useReducedMotion()
  const coarse = useMediaQuery('(pointer: coarse)')
  const viewport = useRef<HTMLDivElement>(null)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const sideRef = useRef(0)
  const lastWidth = useRef(0)
  const [side, setSide] = useState(0)
  const x = useMotionValue(0)

  const width = () => viewport.current?.offsetWidth || 1
  const indicatorX = useTransform(x, (value) => `${Math.min(100, Math.max(0, (-value / width()) * 100))}%`)
  const leftRotateY = useTransform(x, (value) => (reduceMotion ? 0 : Math.max(-18, Math.min(0, (value / width()) * 18))))
  const rightRotateY = useTransform(x, (value) => (reduceMotion ? 0 : Math.min(18, Math.max(0, (1 + value / width()) * 18))))
  const panelRotateY = [leftRotateY, rightRotateY] as const

  function go(next: number, focus = false) {
    const target = Math.min(1, Math.max(0, next))
    if (target !== sideRef.current) haptic(6)
    sideRef.current = target
    setSide(target)
    animate(x, -target * width(), reduceMotion ? { duration: 0 } : SNAP_SPRING)
    if (focus) tabs.current[target]?.focus()
  }

  useEffect(() => {
    const element = viewport.current
    if (!element) return
    const observer = new ResizeObserver(() => {
      if (element.offsetWidth === lastWidth.current) return
      lastWidth.current = element.offsetWidth
      x.set(-sideRef.current * element.offsetWidth)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [x])

  useEffect(() => {
    if (!coarse || reduceMotion || swipeHintShown) return
    swipeHintShown = true
    const controls = animate(x, [0, -36, 0], { duration: 0.9, ease: [0.33, 1, 0.68, 1], delay: 0.55 })
    return () => controls.stop()
  }, [coarse, reduceMotion, x])

  return (
    <motion.div variants={LINE_VARIANTS} className="flex flex-col gap-2">
      <div role="tablist" aria-label={label} className="relative isolate grid grid-cols-2 border border-border">
        <motion.span aria-hidden="true" className="absolute inset-y-0 left-0 w-1/2 bg-foreground" style={{ x: indicatorX }} />
        {SIDES.map((label, index) => (
          <button
            key={label}
            ref={(node) => {
              tabs.current[index] = node
            }}
            type="button"
            role="tab"
            id={`${uid}-tab-${index}`}
            aria-selected={side === index}
            aria-controls={`${uid}-panel-${index}`}
            tabIndex={side === index ? 0 : -1}
            onClick={() => go(index)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight') go(1, true)
              if (event.key === 'ArrowLeft') go(0, true)
            }}
            className={cn(
              'relative z-10 flex h-8 items-center justify-center text-xs text-foreground mix-blend-difference focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-foreground pointer-coarse:h-10',
              side === index && 'font-bold',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div ref={viewport} className="overflow-hidden [perspective:1000px]">
        <motion.div
          className="flex w-[200%]"
          style={{ x, touchAction: 'pan-y', transformStyle: 'preserve-3d' }}
          drag="x"
          dragDirectionLock
          dragConstraints={viewport}
          dragElastic={0.14}
          dragMomentum={false}
          onDragEnd={(_, info) => {
            const flick = Math.abs(info.velocity.x) > FLICK_VELOCITY
            go(flick ? (info.velocity.x < 0 ? 1 : 0) : Math.round(-x.get() / width()))
          }}
        >
          {panels.map((panel, index) => (
            <motion.div
              key={SIDES[index]}
              role="tabpanel"
              id={`${uid}-panel-${index}`}
              aria-labelledby={`${uid}-tab-${index}`}
              inert={side !== index}
              style={{
                rotateY: panelRotateY[index],
                transformOrigin: index === 0 ? 'right center' : 'left center',
              }}
              className={cn(
                'w-1/2 shrink-0 will-change-transform transition-opacity duration-300',
                side !== index && 'opacity-40',
              )}
            >
              {panel}
            </motion.div>
          ))}
        </motion.div>
      </div>
    </motion.div>
  )
}

export function OrderDetail({ order }: { order: FeedOrder }) {
  const reduceMotion = useReducedMotion()
  const wide = useMediaQuery('(min-width: 1024px)')
  const nowMs = useNow()
  const progress = useScramble(true, 640)
  const typed = (text: string, salt: number) => <Scrambled text={text} progress={progress} salt={salt} />

  const running = order.status === 'aktif' || order.status === 'kode'
  const waitedForCode = msBetween(order.createdAt, order.codeAt)
  const duration = msBetween(order.createdAt, order.closedAt)
  const net = netMargin(order)
  const oddCode = hasOddWaCode(order)

  const userLines: Line[] = [
    { label: 'layanan', value: typed(order.service, 1) },
    { label: 'negara', value: typed(order.countryIso ? `${order.countryIso} · ${order.country}` : order.country, 2) },
    {
      label: 'nomor',
      value: typed(order.phone ?? 'belum dapat nomor', 5),
      tone: order.phone ? undefined : 'muted',
      caseSensitive: true,
    },
    { label: 'akun', value: typed(order.user ?? '—', 7), caseSensitive: true },
    { label: 'dibayar', value: formatIDR(order.price) },
    {
      label: 'dana kembali',
      value: order.refunded > 0 ? formatIDR(order.refunded) : '—',
      tone: order.refunded > 0 ? 'success' : 'muted',
    },
    {
      label: 'status',
      value: statusLabel(order),
      tone: order.status === 'gagal' ? 'danger' : order.status === 'batal' ? 'muted' : order.status === 'selesai' ? 'success' : undefined,
    },
    {
      label: 'tunggu kode',
      value:
        waitedForCode !== null
          ? formatClock(waitedForCode)
          : order.status === 'aktif'
            ? `${formatClock(nowMs - Date.parse(order.createdAt))}…`
            : '—',
    },
    {
      label: 'digit kode',
      value: order.codeDigits !== null ? `${order.codeDigits} digit` : '—',
      tone: oddCode ? 'warning' : order.codeDigits === null ? 'muted' : undefined,
    },
    {
      label: 'durasi total',
      value: duration !== null ? formatClock(duration) : running ? 'masih jalan' : '—',
      tone: duration === null ? 'muted' : undefined,
    },
  ]

  const adminLines: Line[] = [
    { label: 'provider', value: typed(order.provider, 4) },
    { label: 'status mentah', value: typed(order.rawStatus, 8) },
    { label: 'masalah', value: order.issue ?? 'aman', tone: order.issue ? 'danger' : 'muted' },
    { label: 'dibuat', value: formatDateTime(order.createdAt) },
    {
      label: 'ditutup',
      value: order.closedAt ? formatDateTime(order.closedAt) : running ? 'masih jalan' : 'tidak tercatat',
      tone: order.closedAt ? undefined : 'muted',
    },
    { label: 'modal', value: order.cost !== null ? formatIDR(order.cost) : '—', tone: order.cost === null ? 'muted' : undefined },
    {
      label: 'kurs',
      value:
        order.costUsd !== null && order.fxRate !== null
          ? `${formatUSD(order.costUsd)} × ${formatIDR(order.fxRate)}`
          : order.costUsd !== null
            ? formatUSD(order.costUsd)
            : '—',
      tone: order.costUsd === null ? 'muted' : undefined,
    },
    {
      label: 'margin',
      value: order.margin !== null ? formatIDR(order.margin, { sign: true }) : running ? 'belum final' : 'tidak dihitung',
      tone: order.margin === null ? 'muted' : order.margin < 0 ? 'danger' : 'success',
    },
  ]
  if (order.refunded > 0 && net !== null) {
    adminLines.push({ label: 'margin bersih', value: formatIDR(net, { sign: true }), tone: net < 0 ? 'danger' : 'success' })
  }

  const userPanel = (
    <SidePanel
      title={SIDES[0]}
      lines={userLines}
      heading={wide}
      note={
        oddCode
          ? `# kode whatsapp selalu ${WA_CODE_DIGITS} digit; kode ini kemungkinan terpotong atau sms nyasar.`
          : undefined
      }
    />
  )
  const adminPanel = <SidePanel title={SIDES[1]} lines={adminLines} heading={wide} />

  return (
    <motion.div
      variants={PANEL_VARIANTS}
      initial={reduceMotion ? false : 'hidden'}
      animate="show"
      className="flex flex-col gap-3 border-t border-dashed border-border px-3 pt-3 pb-4 sm:px-4"
    >
      <motion.div variants={LINE_VARIANTS} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
        <CopyId id={order.id} />
        <span className="flex items-center gap-1.5">
          <Swatch source={order.source} className="size-2" />
          {order.source}
        </span>
        <span className="tabular-nums">umur {formatClock(nowMs - Date.parse(order.createdAt))}</span>
        {order.issue && (
          <Tag tone={ISSUE_TONE}>
            !<span>{order.issue}</span>
          </Tag>
        )}
        {oddCode && <Tag tone="warning">kode wa {order.codeDigits} digit</Tag>}
      </motion.div>

      <OrderTimeline order={order} nowMs={nowMs} />

      {wide ? (
        <div className="grid grid-cols-2 gap-6">
          <TiltPanel maxTilt={4}>
            <div className="flex flex-1 flex-col border border-dashed border-border px-3 py-2.5">{userPanel}</div>
          </TiltPanel>
          <TiltPanel maxTilt={4}>
            <div className="flex flex-1 flex-col border border-dashed border-border px-3 py-2.5">{adminPanel}</div>
          </TiltPanel>
        </div>
      ) : (
        <SwipeSides panels={[userPanel, adminPanel]} />
      )}

      {order.href && (
        <motion.a
          variants={LINE_VARIANTS}
          whileTap={{ scale: 0.98 }}
          href={order.href}
          target="_blank"
          rel="noreferrer"
          className="flex h-9 items-center justify-between gap-2 border border-foreground px-3 text-xs font-bold transition-colors hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none pointer-coarse:h-11 lg:w-72 lg:self-end"
        >
          <span>
            <span aria-hidden="true">{'> '}</span>buka di admin {order.source}
          </span>
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </motion.a>
      )}
    </motion.div>
  )
}
