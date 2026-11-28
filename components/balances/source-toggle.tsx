import { Swatch } from '@/components/dashboard/panel'
import { type OrderSource, SOURCE_FILTERS, type SourceFilter } from '@/lib/order-types'
import { cn } from '@/lib/utils'

export function SourceToggle({ value, onChange }: { value: SourceFilter; onChange: (source: SourceFilter) => void }) {
  return (
    <div role="group" aria-label="Filter sumber" className="flex shrink-0 border border-border sm:self-start">
      {SOURCE_FILTERS.map((source) => {
        const selected = value === source
        return (
          <button
            key={source}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(source)}
            className={cn(
              'flex h-8 flex-1 items-center justify-center gap-1.5 border-r border-border px-3 text-xs last:border-r-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground focus-visible:ring-inset sm:flex-none',
              selected ? 'bg-foreground font-bold text-background' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {source !== 'semua' && (
              <Swatch
                source={source as OrderSource}
                className={cn('size-2', selected && (source === 'ping' ? 'bg-background' : 'border-background'))}
              />
            )}
            {source}
          </button>
        )
      })}
    </div>
  )
}
