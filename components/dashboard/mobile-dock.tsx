'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { logout } from '@/app/login/actions'
import { HUB_PAGES, type HubPage, type HubTabId, hubTabsFor } from '@/components/dashboard/hub-pages'
import { Tag, type Tone } from '@/components/dashboard/panel'
import { ENTER_EASE, haptic } from '@/components/orders/touch'
import { useHubPages, useIsPartner } from '@/components/viewer-context'
import { cn } from '@/lib/utils'

export type DockStatus = 'live' | 'sync' | 'err'

const STATUS_TONE: Record<DockStatus, Tone> = {
  live: 'success',
  sync: 'info',
  err: 'danger',
}

const STATUS_DOT: Record<DockStatus, string> = {
  live: 'bg-success',
  sync: 'bg-info',
  err: 'bg-danger',
}

const POP = { duration: 0.2, ease: ENTER_EASE } as const

const actionClass =
  'inline-flex h-6 items-center px-1.5 text-muted-foreground transition-colors hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none'

function cellClass(active: boolean) {
  return cn(
    'flex h-9 w-full min-w-0 items-center gap-1.5 border-r border-b border-border px-2.5 text-left text-xs transition-colors select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-inset',
    active ? 'bg-foreground font-bold text-background' : 'text-foreground/85 hover:bg-secondary active:bg-secondary',
  )
}

function CellLabel({ prefix, label }: { prefix: string; label: string }) {
  return (
    <>
      <span aria-hidden="true" className="shrink-0 font-normal opacity-50">
        {prefix}
      </span>
      <span className="min-w-0 truncate">{label}</span>
    </>
  )
}

function MenuSection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <nav aria-labelledby={id}>
      <h2
        id={id}
        className="border-b border-dashed border-border px-3 py-1.5 text-[11px] leading-4 font-bold text-muted-foreground"
      >
        <span aria-hidden="true">{'> '}</span>
        {title}
      </h2>
      {/* Cells draw their own right and bottom rules; the outer ones are clipped so only inner grid lines show. */}
      <div className="overflow-hidden border-b border-border">
        <ul className="-mr-px -mb-px grid grid-cols-3">{children}</ul>
      </div>
    </nav>
  )
}

/**
 * Mobile replacement for the top bar: a bordered status line at the bottom of the page column that opens into one
 * flat menu with every page and hub section.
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
  }

  useEffect(() => {
    if (!open) return
    const panel = panelRef.current
    const target =
      panel?.querySelector<HTMLElement>('nav [aria-current="page"]') ?? panel?.querySelector<HTMLElement>('nav a, nav button')
    target?.focus({ preventScroll: true })
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      {/* Holds the dock's height at the end of the page column, so the last rows never sit under it. */}
      <div aria-hidden="true" className="order-last h-[calc(2.5rem+env(safe-area-inset-bottom))] shrink-0 md:hidden" />

      <AnimatePresence>
        {open && (
          <motion.div
            key="backdrop"
            aria-hidden="true"
            className="fixed inset-0 z-40 bg-background/80 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={POP}
            onClick={() => toggle(false)}
          />
        )}
      </AnimatePresence>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden">
        <AnimatePresence>
          {open && (
            <motion.div
              key="panel"
              ref={panelRef}
              id={panelId}
              className="pointer-events-auto flex max-h-[calc(100dvh-5rem)] flex-col overflow-hidden border border-b-0 border-border bg-background text-foreground"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              transition={POP}
            >
              <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border px-3 text-xs">
                <span className="min-w-0 truncate font-bold">
                  <span aria-hidden="true" className="text-muted-foreground">
                    {'> '}
                  </span>
                  {partner ? 'partner' : 'pengelola'}
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  {preview && (
                    <Tag>
                      dev<span className="sr-only"> preview, data contoh</span>
                    </Tag>
                  )}
                  <Tag tone={STATUS_TONE[status]} pulse={status === 'live'}>
                    {status}
                  </Tag>
                  <span aria-hidden="true" className="h-4 w-px bg-border" />
                  {preview ? (
                    <Link href="/login" onClick={() => toggle(false)} className={actionClass}>
                      [login]
                    </Link>
                  ) : (
                    <form action={logout} className="flex">
                      <button type="submit" className={actionClass}>
                        [keluar]
                      </button>
                    </form>
                  )}
                </span>
              </div>

              <div className="min-h-0 overflow-y-auto overscroll-contain">
                <MenuSection id={`${panelId}-pages`} title="halaman">
                  {pages.map((p) => {
                    const active = p.id === page
                    return (
                      <li key={p.id} className="min-w-0">
                        <Link
                          href={preview ? p.devHref : p.href}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => toggle(false)}
                          className={cellClass(active)}
                        >
                          <CellLabel prefix="~/" label={p.label} />
                        </Link>
                      </li>
                    )
                  })}
                </MenuSection>

                <MenuSection id={`${panelId}-hub`} title="hub">
                  {tabs.map((tab, index) => {
                    const active = page === 'dashboard' && tab.id === activeTab
                    const prefix = String(index + 1)
                    return (
                      <li key={tab.id} className="min-w-0">
                        {onSelectTab ? (
                          <button
                            type="button"
                            aria-current={active ? 'page' : undefined}
                            onClick={() => {
                              onSelectTab(tab.id)
                              toggle(false)
                            }}
                            className={cellClass(active)}
                          >
                            <CellLabel prefix={prefix} label={tab.label} />
                          </button>
                        ) : (
                          <Link href={`${hubHref}?tab=${tab.id}`} onClick={() => toggle(false)} className={cellClass(active)}>
                            <CellLabel prefix={prefix} label={tab.label} />
                          </Link>
                        )}
                      </li>
                    )
                  })}
                </MenuSection>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          ref={triggerRef}
          type="button"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          aria-label={open ? 'Tutup menu' : `Buka menu, halaman ${current.label}${currentTab ? `, ${currentTab.label}` : ''}`}
          onClick={() => toggle()}
          className="pointer-events-auto flex h-10 w-full items-stretch border border-border bg-background text-xs text-foreground transition-colors select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-inset active:bg-secondary"
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 px-3">
            <span
              aria-hidden="true"
              className={cn(
                'size-1.5 shrink-0',
                STATUS_DOT[status],
                status === 'live' && 'animate-pulse motion-reduce:animate-none',
              )}
            />
            <span className="min-w-0 truncate">
              <span className="font-bold">{current.label}</span>
              {currentTab && <span className="text-muted-foreground">{` / ${currentTab.label}`}</span>}
            </span>
          </span>
          <span
            aria-hidden="true"
            className={cn(
              'relative flex w-18 shrink-0 items-center justify-center overflow-hidden border-l border-border transition-colors',
              open ? 'bg-foreground font-bold text-background' : 'text-muted-foreground',
            )}
          >
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={open ? 'close' : 'menu'}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={POP}
              >
                {open ? '[tutup]' : '[menu]'}
              </motion.span>
            </AnimatePresence>
          </span>
        </button>
      </div>
    </>
  )
}
