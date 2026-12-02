import { motion } from 'motion/react'
import Link from 'next/link'
import { logout } from '@/app/login/actions'
import { HubMenu } from '@/components/dashboard/hub-menu'
import type { HubPage, HubTabId } from '@/components/dashboard/hub-pages'
import { Tag, type Tone } from '@/components/dashboard/panel'
import { RefreshMeter } from '@/components/motion/refresh-meter'
import { useHubPages } from '@/components/viewer-context'
import { cn } from '@/lib/utils'

const barActionClass =
  'inline-flex h-6 items-center px-1.5 text-muted-foreground transition-colors hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none'

const statusTone: Record<'live' | 'sync' | 'err', Tone> = {
  live: 'success',
  sync: 'info',
  err: 'danger',
}

export type { HubPage }

function SessionAction({ preview }: { preview: boolean }) {
  return preview ? (
    <Link href="/login" className={barActionClass}>
      [login]
    </Link>
  ) : (
    <form action={logout} className="flex">
      <button type="submit" className={barActionClass}>
        [keluar]
      </button>
    </form>
  )
}

function HubNav({ page, preview }: { page: HubPage; preview: boolean }) {
  const pages = useHubPages()
  return (
    <nav aria-label="Halaman hub" className="hidden min-w-0 items-center md:flex">
      {pages.map((p) => {
        const current = p.id === page
        return (
          <Link
            key={p.id}
            href={preview ? p.devHref : p.href}
            aria-current={current ? 'page' : undefined}
            className={cn(barActionClass, current && 'bg-foreground font-bold text-background hover:bg-foreground')}
          >
            [{p.label}]
          </Link>
        )
      })}
    </nav>
  )
}

export function DashboardHeader({
  generatedAt,
  refreshing,
  hasError,
  refreshSeconds,
  preview = false,
  page = 'dashboard',
  title = 'Pantau Hub',
  activeTab,
  onSelectTab,
  nav = true,
}: {
  nav?: boolean
  generatedAt?: string
  refreshing: boolean
  hasError: boolean
  refreshSeconds: number
  preview?: boolean
  page?: HubPage
  title?: string
  activeTab?: HubTabId
  onSelectTab?: (tab: HubTabId) => void
}) {
  const status = hasError ? 'err' : refreshing ? 'sync' : 'live'

  return (
    <header className="frame relative flex h-11 shrink-0 items-center justify-between gap-3 border border-border bg-card/85 px-2 text-xs backdrop-blur-sm">
      <h1 className="sr-only">{title}</h1>

      <div className="flex min-w-0 items-center">
        <span aria-hidden="true" className="hidden shrink-0 items-center gap-2 pr-3 pl-1.5 lg:flex">
          <span className="grid size-5 place-items-center bg-foreground text-[11px] font-bold text-background">p</span>
          <span className="font-bold tracking-wide">
            pantau<span className="text-muted-foreground">@hub</span>
          </span>
          <span className="ml-1.5 h-4 w-px bg-border" />
        </span>
        {nav && (
          <>
            <HubMenu
              page={page}
              preview={preview}
              activeTab={activeTab}
              onSelectTab={onSelectTab}
              className="md:hidden"
            />
            <HubNav page={page} preview={preview} />
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <p aria-live="polite" className="flex items-center gap-1.5">
          {preview && (
            <Tag className="h-6">
              dev<span className="sr-only"> preview, data contoh</span>
            </Tag>
          )}
          <Tag tone={statusTone[status]} pulse={status === 'live'} className="h-6">
            <motion.span
              key={status}
              className="inline-block"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              {status}
            </motion.span>
          </Tag>
        </p>
        <div className={cn('items-center gap-1.5', nav ? 'hidden md:flex' : 'flex')}>
          <span aria-hidden="true" className="h-4 w-px bg-border" />
          <SessionAction preview={preview} />
        </div>
      </div>

      <RefreshMeter cycleKey={generatedAt} seconds={refreshSeconds} status={status} />
    </header>
  )
}
