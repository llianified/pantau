import { Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { RollingNumber } from '@/components/motion/rolling-number'
import { formatIDR } from '@/lib/format'
import type { Stats } from '@/lib/types'

// Before this share of the day has passed, a pace comparison is mostly noise.
const MIN_PROGRESS_FOR_PACE = 0.08
const MIN_PROGRESS_FOR_PROJECTION = 0.25

const HOURS = 24

/** Today's margin filling toward yesterday's full day, one cell per hour, with a mark where yesterday stood by now. */
function PaceMeter({ net, target, progress }: { net: number; target: number; progress: number }) {
  const fill = target > 0 ? Math.min(Math.max(net / target, 0), 1) : 0
  const share = target > 0 ? Math.round((net / target) * 100) : null
  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="img"
        aria-label={
          share === null
            ? 'Belum ada margin kemarin untuk dibandingkan.'
            : `Hari ini ${share}% dari margin kemarin penuh; hari sudah berjalan ${Math.round(progress * 100)}%.`
        }
        className="relative flex h-5 gap-px"
      >
        {Array.from({ length: HOURS }, (_, hour) => {
          const cell = Math.min(Math.max(fill * HOURS - hour, 0), 1)
          const past = (hour + 1) / HOURS <= progress
          return (
            <span key={hour} className={past ? 'relative flex-1 bg-current/15' : 'relative flex-1 bg-current/[0.06]'}>
              <span
                className="absolute inset-y-0 left-0 bg-current transition-[width] duration-700 ease-out motion-reduce:transition-none"
                style={{ width: `${cell * 100}%` }}
              />
            </span>
          )
        })}
        <span
          aria-hidden="true"
          className="absolute -inset-y-1 w-0.5 bg-success transition-[left] duration-700 ease-out motion-reduce:transition-none"
          style={{ left: `calc(${progress * 100}% - 1px)` }}
        />
      </div>
      <div aria-hidden="true" className="flex items-baseline justify-between gap-2 text-[10px] tabular-nums">
        <span className="opacity-55">00</span>
        <span className="text-[11px] opacity-70">
          {share === null ? 'laju kemarin belum ada' : `${share}% dari kemarin penuh`}
        </span>
        <span className="opacity-55">24</span>
      </div>
    </div>
  )
}

export function TodayCard({ stats }: { stats: Stats }) {
  const { today, yesterday, avgNetPerDay } = stats.total
  const progress = stats.dayProgress
  const yesterdayPace = yesterday.net * progress
  const paceDiff = today.net - yesterdayPace
  const showPace = progress >= MIN_PROGRESS_FOR_PACE && yesterday.net > 0
  const projected = progress >= MIN_PROGRESS_FOR_PROJECTION ? today.net / progress : null
  const perOrder = today.orders > 0 ? today.margin / today.orders : 0

  return (
    <section
      aria-labelledby="today-title"
      className="frame @container flex flex-1 flex-col gap-4 bg-foreground p-4 text-background [--frame-color:var(--success)] sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <h2 id="today-title" className="font-bold">
          <span aria-hidden="true">$ </span>margin --hari-ini
        </h2>
        {showPace ? (
          paceDiff >= 0 ? (
            <Tag tone="success">di atas laju kemarin</Tag>
          ) : (
            <Tag tone="warning">di bawah laju kemarin</Tag>
          )
        ) : (
          <Tag>hari baru mulai</Tag>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-center gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="text-5xl font-bold tracking-tighter tabular-nums @md:text-6xl">
            <RollingNumber value={today.net} goodWhen="up" delta />
          </p>
          <p className="text-xs opacity-70 text-pretty @md:text-sm">
            {'# bersih setelah bonus · '}
            {today.orders.toLocaleString('id-ID')} order selesai
            {today.orders > 0 && ` · ${formatIDR(perOrder)}/order`}
          </p>
        </div>
        <PaceMeter net={today.net} target={yesterday.net} progress={progress} />
      </div>

      <dl className="flex flex-col gap-1.5">
        <Stat
          layout="row"
          label="Kemarin jam segini"
          value={
            showPace ? (
              <span className="flex items-baseline gap-2">
                <span className="text-[11px] font-normal opacity-70">
                  {paceDiff >= 0 ? '+' : '−'}
                  {formatIDR(Math.abs(paceDiff))}
                </span>
                <AnimatedNumber value={yesterdayPace} />
              </span>
            ) : (
              '—'
            )
          }
        />
        <Stat layout="row" label="Kemarin penuh" value={<AnimatedNumber value={yesterday.net} />} />
        <Stat layout="row" label="Rata-rata 7 hari" value={<AnimatedNumber value={avgNetPerDay} />} />
        <Stat
          layout="row"
          label="Perkiraan s/d 24:00"
          value={projected === null ? '—' : <AnimatedNumber value={projected} />}
        />
      </dl>
    </section>
  )
}
