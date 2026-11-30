'use client'

import { Menu } from '@base-ui/react/menu'
import Link from 'next/link'
import { useTransition } from 'react'
import { logout } from '@/app/login/actions'
import { HUB_PAGES, type HubPage, type HubTabId, hubTabsFor } from '@/components/dashboard/hub-pages'
import { useHubPages, useIsPartner } from '@/components/viewer-context'
import { cn } from '@/lib/utils'

const itemClass =
  'flex h-10 cursor-default items-center justify-between gap-4 px-2 text-muted-foreground outline-none select-none data-[highlighted]:bg-foreground data-[highlighted]:text-background'

const currentClass = 'font-bold text-foreground'

function Marker({ active }: { active: boolean }) {
  return (
    <span aria-hidden="true" className={cn('tabular-nums', !active && 'invisible')}>
      {'<'}
    </span>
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
  const [signingOut, startSignOut] = useTransition()
  const pages = useHubPages()
  const tabs = hubTabsFor(useIsPartner())
  const current = HUB_PAGES.find((p) => p.id === page) ?? HUB_PAGES[0]
  const hubHref = preview ? '/dev' : '/'

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`Menu hub, halaman saat ini ${current.label}`}
        className={cn(
          'flex h-7 min-w-0 items-center px-1.5 font-bold transition-colors hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none data-[popup-open]:bg-foreground data-[popup-open]:text-background',
          className,
        )}
      >
        <span aria-hidden="true">[</span>
        <span className="truncate">{current.label}</span>
        <span aria-hidden="true" className="ml-1 text-[10px]">
          ▾
        </span>
        <span aria-hidden="true">]</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="start" sideOffset={8} className="z-50">
          <Menu.Popup className="min-w-52 origin-[var(--transform-origin)] border border-border bg-background p-1 font-mono text-xs shadow-xl shadow-black/40 transition-[opacity,transform] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            <Menu.Group>
              <Menu.GroupLabel className="px-2 pt-1 pb-1.5 text-[10px] text-muted-foreground/70"># halaman</Menu.GroupLabel>
              {pages.map((p) => {
                const active = p.id === page
                return (
                  <Menu.LinkItem
                    key={p.id}
                    render={<Link href={preview ? p.devHref : p.href} />}
                    aria-current={active ? 'page' : undefined}
                    className={cn(itemClass, active && currentClass)}
                  >
                    <span>{preview ? p.path.replace('~/', '~/dev/') : p.path}</span>
                    <Marker active={active} />
                  </Menu.LinkItem>
                )
              })}
            </Menu.Group>

            <Menu.Separator className="my-1 h-px bg-border" />

            <Menu.Group>
              <Menu.GroupLabel className="px-2 pt-1 pb-1.5 text-[10px] text-muted-foreground/70">
                # bagian hub
              </Menu.GroupLabel>
              {tabs.map((tab, index) => {
                const active = page === 'dashboard' && tab.id === activeTab
                const label = (
                  <>
                    <span>
                      <span aria-hidden="true" className="opacity-50">
                        {index + 1}:
                      </span>
                      {tab.label}
                    </span>
                    <Marker active={active} />
                  </>
                )
                return onSelectTab ? (
                  <Menu.Item
                    key={tab.id}
                    onClick={() => onSelectTab(tab.id)}
                    className={cn(itemClass, active && currentClass)}
                  >
                    {label}
                  </Menu.Item>
                ) : (
                  <Menu.LinkItem
                    key={tab.id}
                    render={<Link href={`${hubHref}?tab=${tab.id}`} />}
                    className={itemClass}
                  >
                    {label}
                  </Menu.LinkItem>
                )
              })}
            </Menu.Group>

            <Menu.Separator className="my-1 h-px bg-border" />

            {preview ? (
              <Menu.LinkItem render={<Link href="/login" />} className={itemClass}>
                [login]
              </Menu.LinkItem>
            ) : (
              <Menu.Item
                disabled={signingOut}
                closeOnClick={false}
                onClick={() => startSignOut(() => logout())}
                className={cn(itemClass, 'data-[disabled]:opacity-50')}
              >
                {signingOut ? 'keluar…' : '[keluar]'}
              </Menu.Item>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
