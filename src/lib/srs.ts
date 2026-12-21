import type { LineStats } from './types'

const HOUR = 3600_000
const DAY = 24 * HOUR
/** Wait after a line is in box n. Box 0 = failed, so it's due again right away. */
const INTERVALS = [0, 4 * HOUR, 1 * DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY]

export const MAX_BOX = INTERVALS.length - 1

export function newStats(): LineStats {
  return { box: 0, due: 0, attempts: 0, perfect: 0 }
}

export function review(prev: LineStats | undefined, mistakes: number, now = Date.now()): LineStats {
  const s = prev ?? newStats()
  const box = mistakes === 0 ? Math.min(s.box + 1, MAX_BOX) : mistakes === 1 ? Math.max(1, s.box - 1) : 0
  return {
    box,
    due: now + INTERVALS[box],
    attempts: s.attempts + 1,
    perfect: s.perfect + (mistakes === 0 ? 1 : 0),
    lastDrilled: now,
  }
}

export const isDue = (s: LineStats | undefined, now = Date.now()) => !s || s.due <= now

/** Lines that are due (or new) first, weakest boxes first, shuffled within each tier. */
export function orderForDrill<T extends { id: string }>(
  items: T[],
  stats: Record<string, LineStats>,
  mode: 'shuffle' | 'due',
  now = Date.now(),
): T[] {
  const shuffled = shuffle(items)
  if (mode === 'shuffle') return shuffled
  return shuffled
    .filter((i) => isDue(stats[i.id], now))
    .sort((a, b) => (stats[a.id]?.box ?? -1) - (stats[b.id]?.box ?? -1))
}

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function masteryLabel(s: LineStats | undefined): string {
  if (!s || s.attempts === 0) return 'New'
  if (s.box === 0) return 'Learning'
  if (s.box <= 2) return 'Familiar'
  if (s.box <= 4) return 'Solid'
  return 'Mastered'
}
