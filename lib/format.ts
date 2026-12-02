const idr = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
const usd = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function formatIDR(value: number, options: { sign?: boolean } = {}) {
  const rounded = Math.round(value)
  const abs = idr.format(Math.abs(rounded))
  if (rounded < 0) return `−Rp${abs}`
  if (options.sign && rounded > 0) return `+Rp${abs}`
  return `Rp${abs}`
}

export function formatUSD(value: number) {
  return `$${usd.format(value)}`
}

/** 1.5 → "1,5%", up to one decimal. */
export function formatPercent(value: number) {
  return `${value.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`
}

export function formatDay(isoDay: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const [y, m, d] = isoDay.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('id-ID', { ...options, timeZone: 'UTC' })
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Jakarta',
  })
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  })
}

export function addDays(isoDay: string, days: number) {
  const [y, m, d] = isoDay.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + days))
  return date.toISOString().slice(0, 10)
}
