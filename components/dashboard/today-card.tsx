import { Stat, Tag } from '@/components/dashboard/panel'
import { AnimatedNumber } from '@/components/motion/animated-number'
import { RollingNumber } from '@/components/motion/rolling-number'
import { formatIDR } from '@/lib/format'
import type { Stats } from '@/lib/types'

// Before this share of the day has passed, a pace comparison is mostly noise.
const MIN_PROGRESS_FOR_PACE = 0.08
const MIN_PROGRESS_FOR_PROJECTION = 0.25

export function TodayCard({ stats, partner = false }: { stats: Stats; partner?: boolean }) {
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
      className="@container flex flex-1 flex-col gap-4 bg-foreground p-4 text-background sm:p-5"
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

      <div className="flex flex-1 flex-col justify-center gap-1.5">
        <p className="text-4xl font-bold tracking-tight tabular-nums @md:text-5xl">
          <RollingNumber value={today.net} goodWhen="up" delta />
        </p>
        <p className="text-xs opacity-70 text-pretty @md:text-sm">
          {'# bersih setelah bonus · '}
          {today.orders.toLocaleString('id-ID')} order selesai
          {today.orders > 0 && ` · ${formatIDR(perOrder)}/order`}
        </p>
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
        <Stat layout="row" label="Rata-rata 7 hari" value={<AnimatedNumber value={avgNetPerDay} masked={partner} />} />
        <Stat
          layout="row"
          label="Perkiraan s/d 24:00"
          value={projected === null ? '—' : <AnimatedNumber value={projected} />}
        />
      </dl>
    </section>
  )
}
