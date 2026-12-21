import type { Line, Repertoire } from './types'

/** Heading used for lines without a chapter in a repertoire that has chapters. */
export const NO_CHAPTER = 'Other lines'

const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })

/** The repertoire's chapter names, A–Z. Empty when no line has a chapter. */
export function chaptersOf(rep: Repertoire): string[] {
  return [...new Set(rep.lines.map((l) => l.chapter?.trim()).filter((c): c is string => !!c))].sort(natural)
}

/** Lines grouped by chapter, chapters A–Z, unchaptered lines last. */
export function groupByChapter(rep: Repertoire, lines: Line[] = rep.lines): { chapter: string | null; lines: Line[] }[] {
  const chapters = chaptersOf(rep)
  if (chapters.length === 0) return [{ chapter: null, lines }]
  const groups = chapters.map((c) => ({ chapter: c as string | null, lines: lines.filter((l) => l.chapter?.trim() === c) }))
  const rest = lines.filter((l) => !l.chapter?.trim())
  if (rest.length) groups.push({ chapter: null, lines: rest })
  return groups.filter((g) => g.lines.length)
}

/**
 * Drill selection keys, as used in the ?reps= URL parameter: "repId" for a whole
 * repertoire, "repId~Chapter" for one chapter, "repId~" for its unchaptered lines.
 */
export function chapterKey(repId: string, chapter: string | null): string {
  return `${repId}~${chapter ?? ''}`
}

export function linesForKeys(reps: Repertoire[], keys: string[]): { rep: Repertoire; line: Line }[] {
  const out: { rep: Repertoire; line: Line }[] = []
  for (const rep of reps) {
    const whole = keys.includes(rep.id)
    for (const line of rep.lines) {
      if (whole || keys.includes(chapterKey(rep.id, line.chapter?.trim() || null))) out.push({ rep, line })
    }
  }
  return out
}

/** Encode drill selection keys for the ?reps= parameter (chapter names may hold commas). */
export function encodeKeys(keys: string[]): string {
  return encodeURIComponent(keys.map(encodeURIComponent).join(','))
}

/** Inverse of encodeKeys, given the already-decoded query value. */
export function decodeKeys(param: string): string[] {
  return param.split(',').map((k) => {
    try {
      return decodeURIComponent(k)
    } catch {
      return k
    }
  })
}
