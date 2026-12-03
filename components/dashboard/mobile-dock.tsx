'use client'

import {
  ArrowDownToLine,
  Banknote,
  Boxes,
  CalendarDays,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  LogIn,
  LogOut,
  type LucideIcon,
  Menu,
  PiggyBank,
  Receipt,
  Scale,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { logout } from '@/app/login/actions'
import { HUB_PAGES, type HubPage, type HubTabId, hubTabsFor } from '@/components/dashboard/hub-pages'
import { ENTER_EASE, haptic } from '@/components/orders/touch'
import { useHubPages, useIsPartner } from '@/components/viewer-context'
import { cn } from '@/lib/utils'

export type DockStatus = 'live' | 'sync' | 'err'

const PAGE_ICONS: Record<HubPage, LucideIcon> = {
  dashboard: LayoutGrid,
  order: Receipt,
  topup: ArrowDownToLine,
  saldo: Wallet,
  posisi: Scale,
  investasi: PiggyBank,
}

const TAB_ICONS: Record<HubTabId, LucideIcon> = {
  'hari-ini': CalendarDays,
  proyek: Boxes,
  grafik: ChartColumn,
  saldo: Wallet,
  keuangan: Banknote,
  pembeli: Users,
}

const STATUS_DOT: Record<DockStatus, string> = {
  live: 'bg-success',
  sync: 'bg-info',
  err: 'bg-danger',
}

const POP = { duration: 0.24, ease: ENTER_EASE } as const

const rowClass =
  'flex h-11 w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm transition-colors outline-none hover:bg-secondary focus-visible:bg-secondary active:bg-secondary'

function Row({
  icon: Icon,
  label,
  active,
  chevron,
}: {
  icon: LucideIcon
  label: string
  active?: boolean
  chevron?: boolean
}) {
  return (
    <>
      <Icon aria-hidden="true" className={cn('size-4 shrink-0', active ? 'text-foreground' : 'text-muted-foreground')} />
      <span className={cn('min-w-0 flex-1 truncate', active ? 'font-bold text-foreground' : 'text-foreground/85')}>
        {label}
      </span>
      {chevron && <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
    </>
  )
}

/**
 * Mobile replacement for the top bar: a compact pill floating at the bottom that opens into the page menu.
 * The hub row drills into its sections with a back row, like Vercel's dashboard menu.
 */
export function MobileDock({
  page,
  preview,
  status,
  activeTab,
  onSelectTab,
}: {
  page: HubPage
  preview: boolean
  status: DockStatus
  activeTab?: HubTabId
  onSelectTab?: (tab: HubTabId) => void
}) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'pages' | 'hub'>('pages')
  const reduceMotion = useReducedMotion()
  const panelId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const pages = useHubPages()
  const partner = useIsPartner()
  const tabs = hubTabsFor(partner)
  const current = HUB_PAGES.find((p) => p.id === page) ?? HUB_PAGES[0]
  const currentTab = page === 'dashboard' ? tabs.find((tab) => tab.id === activeTab) : undefined
  const hubHref = preview ? '/dev' : '/'

  function toggle(next = !open) {
    haptic(next ? 8 : 5)
    setOpen(next)
    if (next) setView(page === 'dashboard' ? 'hub' : 'pages')
  }

  function goTo(nextView: 'pages' | 'hub') {
    haptic(6)
    setView(nextView)
  }

  useEffect(() => {
    if (!open) return
    panelRef.current?.querySelector<HTMLElement>('a, button')?.focus({ preventScroll: true })
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, view])

  const slide = reduceMotion ? 0 : 24
  const viewMotion = (direction: 1 | -1) => ({
    initial: { opacity: 0, x: direction * slide },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -direction * slide },
    transition: POP,
  })

  return (
    <>
      {/* Holds the dock's height at the end of the page column, so the last rows never sit under it. */}
      <div aria-hidden="true" className="order-last h-[calc(3rem+env(safe-area-inset-bottom))] shrink-0 md:hidden" />

      <AnimatePresence>
        {open && (
          <motion.div
            key="backdrop"
            aria-hidden="true"
            className="fixed inset-0 z-40 bg-background/70 backdrop-blur-sm md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={POP}
            onClick={() => toggle(false)}
          />
        )}
      </AnimatePresence>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        <AnimatePresence>
          {open && (
            <motion.div
              key="panel"
              ref={panelRef}
              id={panelId}
              className="pointer-events-auto w-full max-w-sm origin-bottom overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl shadow-black/70"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
              transition={POP}
            >
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5 text-[11px] text-muted-foreground">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="font-bold text-foreground">pantau</span>
                  <span aria-hidden="true">/</span>
                  <span className="truncate">{partner ? 'partner' : 'pengelola'}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  {preview && <span className="rounded-full border border-border px-1.5 py-px">dev</span>}
                  <span className="flex items-center gap-1.5 rounded-full border border-border px-1.5 py-px">
                    <span aria-hidden="true" className={cn('size-1.5 rounded-full', STATUS_DOT[status])} />
                    {status}
                  </span>
                </span>
              </div>

              <motion.div layout={!reduceMotion} transition={POP} className="relative max-h-[calc(100dvh-10rem)] overflow-y-auto overscroll-contain p-2">
                <AnimatePresence mode="popLayout" initial={false}>
                  {view === 'pages' ? (
                    <motion.nav key="pages" aria-label="Halaman" {...viewMotion(-1)}>
                      <ul className="flex flex-col gap-0.5">
                        {pages.map((p) => {
                          const active = p.id === page
                          const Icon = PAGE_ICONS[p.id]
                          return (
                            <li key={p.id}>
                              {p.id === 'dashboard' ? (
                                <button
                                  type="button"
                                  onClick={() => goTo('hub')}
                                  className={cn(rowClass, active && 'bg-secondary')}
                                  aria-label={`${p.label}, buka bagian hub`}
                                >
                                  <Row icon={Icon} label={p.label} active={active} chevron />
                                </button>
                              ) : (
                                <Link
                                  href={preview ? p.devHref : p.href}
                                  aria-current={active ? 'page' : undefined}
                                  onClick={() => toggle(false)}
                                  className={cn(rowClass, active && 'bg-secondary')}
                                >
                                  <Row icon={Icon} label={p.label} active={active} />
                                </Link>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    </motion.nav>
                  ) : (
                    <motion.nav key="hub" aria-label="Bagian hub" {...viewMotion(1)}>
                      <button type="button" onClick={() => goTo('pages')} className={cn(rowClass, 'text-muted-foreground')}>
                        <ChevronLeft aria-hidden="true" className="size-4 shrink-0" />
                        <span className="flex-1 truncate">
                          hub <span className="text-muted-foreground">/ semua halaman</span>
                        </span>
                      </button>
                      <div aria-hidden="true" className="mx-3 my-1 h-px bg-border" />
                      <ul className="flex flex-col gap-0.5">
                        {tabs.map((tab) => {
                          const active = page === 'dashboard' && tab.id === activeTab
                          const Icon = TAB_ICONS[tab.id]
                          const className = cn(rowClass, active && 'bg-secondary')
                          return (
                            <li key={tab.id}>
                              {onSelectTab ? (
                                <button
                                  type="button"
                                  aria-current={active ? 'page' : undefined}
                                  onClick={() => {
                                    onSelectTab(tab.id)
                                    toggle(false)
                                  }}
                                  className={className}
                                >
                                  <Row icon={Icon} label={tab.label} active={active} />
                                </button>
                              ) : (
                                <Link href={`${hubHref}?tab=${tab.id}`} onClick={() => toggle(false)} className={className}>
                                  <Row icon={Icon} label={tab.label} active={active} />
                                </Link>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    </motion.nav>
                  )}
                </AnimatePresence>
              </motion.div>

              <div className="border-t border-border p-2">
                {preview ? (
                  <Link href="/login" onClick={() => toggle(false)} className={rowClass}>
                    <Row icon={LogIn} label="login" />
                  </Link>
                ) : (
                  <form action={logout}>
                    <button type="submit" className={rowClass}>
                      <Row icon={LogOut} label="keluar" />
                    </button>
                  </form>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          ref={triggerRef}
          type="button"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          aria-label={open ? 'Tutup menu' : `Buka menu, halaman ${current.label}${currentTab ? `, ${currentTab.label}` : ''}`}
          onClick={() => toggle()}
          whileTap={reduceMotion ? undefined : { scale: 0.96 }}
          className="pointer-events-auto flex h-12 max-w-full items-center rounded-full border border-border bg-popover/90 text-sm text-popover-foreground shadow-2xl shadow-black/70 backdrop-blur-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex min-w-0 items-center gap-2.5 pr-4 pl-5">
            <span aria-hidden="true" className="relative flex size-2 shrink-0">
              {status === 'live' && (
                <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
              )}
              <span className={cn('relative size-2 rounded-full', STATUS_DOT[status])} />
            </span>
            <span className="min-w-0 truncate">
              <span className="font-bold">{current.label}</span>
              {currentTab && <span className="text-muted-foreground">{` / ${currentTab.label}`}</span>}
            </span>
          </span>
          <span aria-hidden="true" className="h-6 w-px shrink-0 bg-border" />
          <span aria-hidden="true" className="relative flex size-12 shrink-0 items-center justify-center">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={open ? 'close' : 'menu'}
                className="flex"
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -90, scale: 0.6 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: 90, scale: 0.6 }}
                transition={POP}
              >
                {open ? <X className="size-5" /> : <Menu className="size-5" />}
              </motion.span>
            </AnimatePresence>
          </span>
        </motion.button>
      </div>
    </>
  )
}
