import { cn } from '@/lib/utils'

export function TerminalBar({
  path,
  action,
  children,
}: {
  path: string
  action?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <div className="relative flex items-center justify-between gap-3 border border-border bg-foreground/[0.025] px-3 py-1.5 text-xs">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className="flex shrink-0 gap-1.5">
          <span className="size-2.5 bg-success" />
          <span className="size-2.5 border border-muted-foreground" />
          <span className="size-2.5 border border-muted-foreground" />
        </span>
        <span className={cn('truncate text-muted-foreground', (action || children) && 'hidden sm:block')}>
          pantau@hub:{path}
        </span>
      </div>
      {action}
      {children}
    </div>
  )
}
