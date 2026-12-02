/**
 * A chart column grows in by scaling its whole stack from the baseline, which stays on the compositor, instead of
 * animating each segment's height and relaying out the chart every frame. Later data changes still ease the segment
 * heights with a plain CSS transition.
 */
export const BAR_STACK = 'flex h-full flex-col justify-end origin-bottom'

export const BAR_SEGMENT = 'shrink-0 transition-[height] duration-500 ease-out motion-reduce:transition-none'
