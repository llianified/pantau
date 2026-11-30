import { motion } from 'motion/react'
import Link from 'next/link'
import { logout } from '@/app/login/actions'
import { HubMenu } from '@/components/dashboard/hub-menu'
import { HUB_PAGES, type HubPage, type HubTabId } from '@/components/dashboard/hub-pages'
import { Tag, type Tone } from '@/components/dashboard/panel'
import { RefreshMeter } from '@/components/motion/refresh-meter'
import { TerminalBar } from '@/components/terminal-bar'
import { useHubPages } from '@/components/viewer-context'
import { formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'

const barActionClass =
  'px-1.5 py-0.5 text-muted-foreground transition-colors hover:bg-foreground hover:text-background focus-visible:bg-foreground focus-visible:text-background focus-visible:outline-none'

const statusTone: Record<'live' | 'sync' | 'err', Tone> = {
  live: 'success',
  sync: 'info',
  err: 'danger',
}

export type { HubPage }

const PAGES = HUB_PAGES

function SessionAction({ preview }: { preview: boolean }) {
  return preview ? (
    <Link href="/login" className={barActionClass}>
      [login]
    </Link>
  ) : (
    <form action={logout}>
      <button type="submit" className={barActionClass}>
        [keluar]
      </button>
    </form>
  )
}

function HubNav({ page, preview }: { page: HubPage; preview: boolean }) {
  const pages = useHubPages()
  return (
    <nav aria-label="Halaman hub" className="hidden sm:flex">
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
  command = './pantau --ping --nokosly',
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
  command?: string
  activeTab?: HubTabId
  onSelectTab?: (tab: HubTabId) => void
}) {
  const status = hasError ? 'err' : refreshing ? 'sync' : 'live'
  const path = PAGES.find((p) => p.id === page)?.path ?? '~/'

  return (
    <header className="flex shrink-0 flex-col gap-3">
      <TerminalBar
        path={preview ? path.replace('~/', '~/dev/') : path}
        action={
          <div className="flex shrink-0 items-center gap-1">
            {nav && (
              <>
                <HubMenu
                  page={page}
                  preview={preview}
                  activeTab={activeTab}
                  onSelectTab={onSelectTab}
                  className="sm:hidden"
                />
                <HubNav page={page} preview={preview} />
              </>
            )}
            <div className={cn('items-center gap-1', nav ? 'hidden sm:flex' : 'flex')}>
              <span aria-hidden="true" className="text-border">
                |
              </span>
              <SessionAction preview={preview} />
            </div>
          </div>
        }
      >
        <RefreshMeter cycleKey={generatedAt} seconds={refreshSeconds} status={status} />
      </TerminalBar>

      <div className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="truncate text-[11px] text-muted-foreground">
            <span aria-hidden="true">$ </span>
            {command} {preview ? '--mock' : '--live'}
          </p>
          <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">
            {title}
            <span aria-hidden="true" className="terminal-cursor ml-2" />
          </h1>
        </div>
        <div className="flex shrink-0 items-start gap-1.5">
          <p
            aria-live="polite"
            className="flex flex-col items-end gap-1.5 text-[11px] text-muted-foreground tabular-nums"
          >
            <span className="flex gap-1.5">
              {preview && (
                <Tag>
                  dev<span className="sr-only"> preview, data contoh</span>
                </Tag>
              )}
              <Tag tone={statusTone[status]} pulse={status === 'live'}>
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
            </span>
            <span>
              <motion.span
                key={generatedAt ?? 'connecting'}
                initial={{ opacity: 0.35 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6 }}
              >
                {generatedAt ? `${formatTime(generatedAt)} WIB` : 'menghubungkan…'}
              </motion.span>
              <span className="hidden sm:inline"> · auto {refreshSeconds} dtk</span>
            </span>
          </p>
        </div>
      </div>
    </header>
  )
}
