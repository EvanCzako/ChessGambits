export type Side = 'white' | 'black'

export interface Line {
  id: string
  name: string
  /** SAN moves from the starting position, both sides. */
  moves: string[]
  notes?: string
  /** Optional grouping inside a repertoire, e.g. "Accepted" or "Declined". */
  chapter?: string
}

export interface Repertoire {
  id: string
  name: string
  /** The side you play in this repertoire. */
  color: Side
  description?: string
  lines: Line[]
}

/** Leitner-style spaced-repetition record for one line. */
export interface LineStats {
  box: number
  due: number
  attempts: number
  perfect: number
  lastDrilled?: number
}

export interface Settings {
  engineDepth: number
  engineLines: number
  autoPlayDelay: number
  showCoordinates: boolean
  /** How lines are ordered in a repertoire: by move order, or by name A–Z. */
  lineSort: 'moves' | 'name'
  /** Color palette id, see src/lib/theme.ts. */
  theme: string
}

export interface AppData {
  version: 1
  repertoires: Repertoire[]
  stats: Record<string, LineStats>
  settings: Settings
  /** One-time data upgrades that have already run in this browser. */
  migrations?: string[]
}
