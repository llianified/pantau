/** Relative change from `previous` to `current` (0.12 is +12%); null when there is nothing to compare against. */
export function relativeChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null
  return (current - previous) / Math.abs(previous)
}
