'use client'

import { Menu } from '@base-ui/react/menu'
import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useId, useState, useTransition } from 'react'
import { logout } from '@/app/login/actions'
import { HUB_PAGES, type HubPage, type HubTabId, hubTabsFor } from '@/components/dashboard/hub-pages'
import { Scrambled, useScramble } from '@/components/motion/scramble'
import { haptic, LINE_VARIANTS, PANEL_VARIANTS, SNAP_SPRING } from '@/components/orders/touch'
import { useHubPages, useIsPartner } from '@/components/viewer-context'
import { cn } from '@/lib/utils'

type Page = (typeof HUB_PAGES)[number]

const chipClass =
  'flex items-center gap-1.5 border px-2 py-1.5 outline-none select-none transition-colors data-[highlighted]:border-foreground data-[highlighted]:bg-foreground data-[highlighted]:text-background pointer-coarse:py-2'

/** One block slides between highlighted rows, following Base UI's own highlight for pointer and keyboard alike. */
function Highlight() {
  return (
    <motion.span
      layoutId="hub-menu-highlight"
      aria-hidden="true"
      className="absolute inset-0 -z-10 bg-foreground"
      transition={SNAP_SPRING}
    />
  )
}

/** Mounts with every open, so the prompt prints, paths scramble in and rows type out line by line each time. */
function MenuBody({
  pages,
  page,
  preview,
  activeTab,
  onSelectTab,
}: {
  pages: Page[]
  page: HubPage
  preview: boolean
  activeTab?: HubTabId
  onSelectTab?: (tab: HubTabId) => void
}) {
  const reduceMotion = useReducedMotion()
  const uid = useId()
  const progress = useScramble(true, 650)
  const [signingOut, startSignOut] = useTransition()
  const partner = useIsPartner()
  const tabs = hubTabsFor(partner)
  const hubHref = preview ? '/dev' : '/'

  return (
    <motion.div
      variants={PANEL_VARIANTS}
      initial={reduceMotion ? false : 'hidden'}
      animate="show"
      className="flex flex-col"
    >
      <motion.p
        variants={LINE_VARIANTS}
        className="flex items-center justify-between gap-3 border-b border-dashed border-border px-3 py-2 text-[11px]"
      >
        <span className="min-w-0 truncate">
          <span className="text-muted-foreground">pantau:</span>
          <span className="font-bold">~$</span> ls halaman
          <span aria-hidden="true" className="terminal-cursor ml-1" />
        </span>
        <span className="shrink-0 text-muted-foreground tabular-nums">{`${pages.length} item`}</span>
      </motion.p>

      <LayoutGroup id={`${uid}-pages`}>
        <Menu.Group className="flex flex-col p-1">
          <Menu.GroupLabel className="sr-only">Halaman</Menu.GroupLabel>
          {pages.map((p, index) => {
            const active = p.id === page
            const path = preview ? p.path.replace('~/', '~/dev/') : p.path
            return (
              <Menu.LinkItem
                key={p.id}
                aria-current={active ? 'page' : undefined}
                label={p.label}
                render={({ children, ...props }, state) => (
                  <Link {...props} href={preview ? p.devHref : p.href}>
                    {state.highlighted && <Highlight />}
                    {children}
                  </Link>
                )}
                className="group relative isolate flex items-center gap-3 px-2 py-2 outline-none select-none data-[highlighted]:text-background pointer-coarse:py-2.5"
              >
                <motion.span variants={LINE_VARIANTS} className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center text-[10px] font-bold tabular-nums',
                      active
                        ? 'bg-foreground text-background group-data-[highlighted]:bg-background group-data-[highlighted]:text-foreground'
                        : 'border border-current/40 text-muted-foreground group-data-[highlighted]:text-background',
                    )}
                  >
                    {index + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className={cn('truncate text-sm leading-none', active && 'font-bold')}>
                      <Scrambled text={path} progress={progress} salt={index} />
                    </span>
                    <span className="truncate text-[11px] leading-none text-muted-foreground group-data-[highlighted]:text-background/70">
                      {p.blurb}
                    </span>
                  </span>
                  {active && (
                    <span className="shrink-0 text-[10px] font-bold">
                      <span aria-hidden="true">{'< '}</span>di sini
                    </span>
                  )}
                </motion.span>
              </Menu.LinkItem>
            )
          })}
        </Menu.Group>
      </LayoutGroup>

      <Menu.Group className="flex flex-col gap-1 border-t border-dashed border-border p-1">
        <Menu.GroupLabel className="px-2 pt-1 text-[10px] text-muted-foreground"># bagian hub</Menu.GroupLabel>
        <div className="grid grid-cols-2 gap-1">
          {tabs.map((tab, index) => {
            const active = page === 'dashboard' && tab.id === activeTab
            const className = cn(chipClass, active ? 'border-foreground font-bold' : 'border-dashed border-border text-muted-foreground')
            const content = (
              <motion.span variants={LINE_VARIANTS} className="flex min-w-0 items-center gap-1.5">
                <span aria-hidden="true" className="opacity-50 tabular-nums">{`${index + 1}:`}</span>
                <span className="truncate">{tab.label}</span>
              </motion.span>
            )
            return onSelectTab ? (
              <Menu.Item key={tab.id} label={tab.label} onClick={() => onSelectTab(tab.id)} className={className}>
                {content}
              </Menu.Item>
            ) : (
              <Menu.LinkItem
                key={tab.id}
                label={tab.label}
                render={<Link href={`${hubHref}?tab=${tab.id}`} />}
                className={className}
              >
                {content}
              </Menu.LinkItem>
            )
          })}
        </div>
      </Menu.Group>

      <motion.div
        variants={LINE_VARIANTS}
        className="flex items-center justify-between gap-2 border-t border-dashed border-border py-1 pr-1 pl-3 text-[10px] text-muted-foreground"
      >
        <span className="min-w-0 truncate">
          {`# ${partner ? 'partner' : 'pengelola'}`}
          <span className="pointer-coarse:hidden">{` · tekan 1–${pages.length} · esc tutup`}</span>
        </span>
        {preview ? (
          <Menu.LinkItem
            render={<Link href="/login" />}
            className="px-1.5 py-1 font-bold text-foreground outline-none data-[highlighted]:bg-foreground data-[highlighted]:text-background"
          >
            [login]
          </Menu.LinkItem>
        ) : (
          <Menu.Item
            disabled={signingOut}
            closeOnClick={false}
            onClick={() => startSignOut(() => logout())}
            className="px-1.5 py-1 font-bold text-foreground outline-none data-[disabled]:opacity-50 data-[highlighted]:bg-foreground data-[highlighted]:text-background"
          >
            {signingOut ? 'keluar…' : '[keluar]'}
          </Menu.Item>
        )}
      </motion.div>
    </motion.div>
  )
}

export function HubMenu({
  page,
  preview,
  activeTab,
  onSelectTab,
  className,
}: {
  page: HubPage
  preview: boolean
  activeTab?: HubTabId
  onSelectTab?: (tab: HubTabId) => void
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const pages = useHubPages()
  const current = HUB_PAGES.find((p) => p.id === page) ?? HUB_PAGES[0]

  // Digits jump straight to a page, like picking a numbered entry in a terminal menu.
  function jump(event: React.KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey || !/^[1-9]$/.test(event.key)) return
    const target = pages[Number(event.key) - 1]
    if (!target) return
    event.preventDefault()
    haptic(9)
    setOpen(false)
    if (target.id !== page) router.push(preview ? target.devHref : target.href)
  }

  return (
    <Menu.Root
      open={open}
      onOpenChange={(next) => {
        if (next) haptic(8)
        setOpen(next)
      }}
    >
      <Menu.Trigger
        aria-label={`Menu hub, halaman saat ini ${current.label}`}
        className={cn(
          'group flex h-7 min-w-0 items-center px-1.5 font-bold transition-colors hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none data-[popup-open]:relative data-[popup-open]:z-50 data-[popup-open]:bg-foreground data-[popup-open]:text-background',
          className,
        )}
      >
        <span aria-hidden="true">[</span>
        <span className="truncate">{current.label}</span>
        <span
          aria-hidden="true"
          className="ml-1 inline-block text-[10px] transition-transform duration-200 group-data-[popup-open]:rotate-180"
        >
          ▾
        </span>
        <span aria-hidden="true">]</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Backdrop className="fixed inset-0 z-40 bg-background/60 backdrop-blur-[2px] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Menu.Positioner side="bottom" align="start" sideOffset={10} alignOffset={-9} collisionPadding={12} className="z-50">
          <Menu.Popup
            onKeyDown={jump}
            className="w-[calc(100vw-1.5rem)] sm:w-[min(calc(100vw-2rem),22rem)] origin-[var(--transform-origin)] border border-foreground bg-background font-mono text-xs shadow-2xl shadow-black/60 outline-none transition-[opacity,transform] duration-200 ease-out data-[ending-style]:-translate-y-1 data-[ending-style]:opacity-0 data-[starting-style]:-translate-y-1 data-[starting-style]:opacity-0"
          >
            <MenuBody pages={pages} page={page} preview={preview} activeTab={activeTab} onSelectTab={onSelectTab} />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
